"""Cached greetings: ids, wav roundtrip, pregen, playback gain."""
from __future__ import annotations

import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from queue import Queue

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import greet
import server


class GreetCacheTests(unittest.TestCase):
    def test_greetings_are_cached_once_and_played_from_the_wav(self):
        tmp = Path(tempfile.mkdtemp())
        self.assertEqual(greet.greet_path(tmp, "greet-1"), tmp / "omnivoice" / "greet-1.wav")
        self.assertIsNone(greet.greet_path(tmp, "../greet-1"))
        self.assertIsNone(greet.greet_path(tmp, "greet-1/../greet-2"))
        self.assertIsNone(greet.greet_path(tmp, ""))

        wav = greet.greet_path(tmp, "greet-2")
        greet.write_wav(wav, np.array([0.0, 0.5, -0.5], dtype=np.float32), 24000)
        pcm, sr = greet.read_wav(wav)
        self.assertEqual(sr, 24000)
        self.assertEqual(pcm.size, 3)
        self.assertLess(abs(float(pcm[1]) - 0.5), 0.001)
        self.assertLess(abs(float(pcm[2]) + 0.5), 0.001)
        self.assertIsNone(greet.read_wav(wav.with_name("missing.wav")))
        wav.write_bytes(b"not a wav")
        self.assertIsNone(greet.read_wav(wav))

        real_models = server.MODELS
        server.MODELS = tmp
        try:
            engine = server.Engine.__new__(server.Engine)
            engine.cfg = {"volume": 0.5}
            engine._omni = object()
            engine._tts = None
            engine._session_tts = None
            engine._omni_loading = False
            engine._synth_lock = threading.Lock()
            calls = []

            def fake_synth(text, gain=True):
                calls.append(text)
                return np.full(8, 0.8, dtype=np.float32), 22050

            engine._synth = fake_synth

            third = greet.greet_path(tmp, "greet-3")
            pcm, sr = engine._greet_audio("greet-3", "Hola.")
            self.assertEqual(sr, 22050)
            self.assertEqual(calls, ["Hola."])
            self.assertTrue(third.is_file())
            self.assertLess(abs(float(pcm[0]) - 0.4), 0.01)

            pcm, sr = engine._greet_audio("greet-3", "Hola.")
            self.assertEqual(calls, ["Hola."])
            pcm, sr = engine._greet_audio("greet-2", "Otra.")
            self.assertEqual(calls, ["Hola.", "Otra."])
            self.assertIsNotNone(greet.read_wav(wav))

            engine._greet_texts = {}
            engine._greet_lock = threading.Lock()
            engine._greet_busy = False
            engine._closed = False
            engine._want_tts = True
            engine.prepare_greetings([
                {"id": "greet-4", "text": "Buenas."},
                {"id": "../greet-5", "text": "x"},
                {"id": "greet-6", "text": ""},
            ])
            fourth = greet.greet_path(tmp, "greet-4")
            deadline = time.time() + 10
            while not fourth.is_file() and time.time() < deadline:
                time.sleep(0.02)
            self.assertTrue(fourth.is_file())
            while engine._greet_busy and time.time() < deadline:
                time.sleep(0.02)
            self.assertFalse(engine._greet_busy)
            self.assertFalse(greet.greet_path(tmp, "greet-6").exists())

            engine.prepare_greetings([{"id": "greet-4", "text": "Buenas."}])
            self.assertFalse(engine._greet_busy)

            engine._speak_q = Queue()
            engine._live_id = 7
            engine.enqueue_greet("greet-1", "Hola.", 7)
            kind, rid, payload = engine._speak_q.get_nowait()
            self.assertEqual(kind, "greet")
            self.assertEqual(rid, 7)
            self.assertEqual(payload, ("greet-1", "Hola."))
        finally:
            server.MODELS = real_models


if __name__ == "__main__":
    unittest.main()
