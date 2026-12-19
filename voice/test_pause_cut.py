"""Pause-before-cut: adaptive silence and capture-chunk caps."""
from __future__ import annotations

import sys
import threading
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import server


class PauseCutTests(unittest.TestCase):
    def test_sidecar_cuts_on_the_chosen_pause_shorter_while_the_phrase_is_short(self):
        self.assertEqual(server.end_silence_ms(1400, 400), 1000)
        self.assertEqual(server.end_silence_ms(2200, 1499), 1000)
        self.assertEqual(server.end_silence_ms(1400, 4352), 1400)
        self.assertEqual(server.end_silence_ms(2200, 5000), 2200)
        self.assertEqual(server.end_silence_ms(800, 200), 800)
        self.assertEqual(server.end_silence_ms(None, 4000), 1400)
        self.assertEqual(server.end_silence_ms("nope", 4000), 1400)
        self.assertEqual(server.end_silence_ms(0, 4000), 1400)

    def test_full_sentence_survives_thinking_pauses_and_caps_still_close_the_mic(self):
        class VAD:
            loud = 0.0

            def reset(self):
                pass

            def prob(self, frame):
                return self.loud

        cut = []
        real_asyncio = server.asyncio

        class FakeAsyncio:
            @staticmethod
            def run_coroutine_threadsafe(coro, loop):
                cut.append(True)
                coro.close()

        server.asyncio = FakeAsyncio
        vad = VAD()

        def at(seconds, speech_ms, silence_ms, hold=False):
            eng = server.Engine.__new__(server.Engine)
            eng.cfg = {"commandSilenceMs": 1400}
            eng._lock = threading.Lock()
            eng.capturing = True
            eng.hold = hold
            eng.follow = False
            eng.follow_s = 0.0
            eng.buffer = np.zeros(0, dtype=np.float32)
            eng.vad_buf = np.zeros(0, dtype=np.float32)
            eng.speech_ms = speech_ms
            eng.silence_ms = silence_ms
            eng._vad = vad
            eng.loop = None
            eng.started_at = 100.0
            return eng

        def feeds(eng, seconds):
            cut.clear()
            eng._capture_chunk(np.zeros(1024, dtype=np.float32), 100.0 + seconds)
            return bool(cut)

        try:
            self.assertFalse(feeds(at(11, 4352, 700), 11), "a 0.7 s pause still cuts a full sentence")
            self.assertTrue(feeds(at(11, 4352, 1350), 11), "a 1.4 s pause did not cut")
            self.assertTrue(feeds(at(3, 800, 1000), 3), "a short phrase waited for the long pause")
            short = at(3, 800, 760)
            short.cfg["commandSilenceMs"] = 800
            self.assertTrue(feeds(short, 3), "Corta did not cut at 0.8 s")
            self.assertTrue(feeds(at(11, 0, 9000), 11), "silent listen no longer times out")
            self.assertFalse(feeds(at(11, 9000, 0), 11), "a sentence in progress was cut at 10 s")
            self.assertTrue(feeds(at(31, 9000, 0), 31), "the 30 s cap did not fire")
        finally:
            server.asyncio = real_asyncio


if __name__ == "__main__":
    unittest.main()
