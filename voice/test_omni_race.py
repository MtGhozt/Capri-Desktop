"""Concurrent OmniVoice loads: one thread, gen guard, lock, recover notice."""
from __future__ import annotations

import os
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from queue import Queue

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import server


class OmniRaceTests(unittest.TestCase):
    def setUp(self):
        self._saved = {
            name: getattr(server, name)
            for name in (
                "log", "free_vram_mib", "total_vram_mib", "try_acquire_omni_lock",
                "release_omni_lock", "preload_torch", "import_omnivoice", "model_cached",
                "load_kokoro", "OmniVoiceTTS",
            )
        }
        self.logs = []
        self.events = []
        server.log = self.logs.append
        server.free_vram_mib = lambda: 4096
        server.total_vram_mib = lambda: 8192
        try:
            server.OMNI_BLOCK_FILE.unlink(missing_ok=True)
        except Exception:
            pass
        self._real_acquire = server.try_acquire_omni_lock
        self._real_release = server.release_omni_lock
        server.try_acquire_omni_lock = lambda *a, **k: True
        server.release_omni_lock = lambda *a, **k: None
        server.preload_torch = lambda log=None: True
        server.import_omnivoice = lambda *a, **k: (None, None, None)
        server.model_cached = lambda *a, **k: True

        class FakeEngine:
            def close(self):
                pass

        server.load_kokoro = lambda models, log, speed: FakeEngine()

    def tearDown(self):
        for name, value in self._saved.items():
            setattr(server, name, value)
        try:
            server.OMNI_BLOCK_FILE.unlink(missing_ok=True)
        except Exception:
            pass

    def _bare(self):
        eng = server.Engine.__new__(server.Engine)
        eng.cfg = {
            "tts": "auto", "ttsRef": "ref/my_ref.wav", "ttsDesign": "voz",
            "ttsMoods": {}, "ttsSpeed": 1.0, "ttsSteps": 16, "replyMode": "voice",
            "sleeping": False, "localLlm": False, "enabled": True, "inputDevice": None,
        }
        eng._tts_lock = threading.Lock()
        eng._tts = None
        eng._omni = None
        eng._omni_loading = False
        eng._omni_blocked = None
        eng._omni_notice_shown = False
        eng._omni_gen = 0
        eng._want_tts = False
        eng._tts_state = ("off", "off")
        eng._tts_announced = False
        eng._downloads = 0
        eng._session_tts = None
        eng._synth_lock = threading.Lock()
        eng._vram_budget = lambda: (4000, 4000, False)
        eng.broadcast = self.events.append
        eng._set_download = lambda on: None
        eng.reply_mode = lambda: "voice"
        return eng

    def test_omnivoice_load_races_one_thread_gen_guard_lock_recover_notice(self):
        events = self.events
        logs = self.logs

        class OkOmni:
            def __init__(self, *args, **kwargs):
                pass

            def load(self, **kwargs):
                pass

            def close(self):
                pass

        class SlowThenOkOmni:
            calls = 0
            barrier = threading.Barrier(2)

            def __init__(self, *args, **kwargs):
                SlowThenOkOmni.calls += 1
                self.n = SlowThenOkOmni.calls

            def load(self, **kwargs):
                if self.n == 1:
                    SlowThenOkOmni.barrier.wait(timeout=5)
                    raise RuntimeError("expected mat1 and mat2 to have the same dtype, but got: float != Half")
                SlowThenOkOmni.barrier.wait(timeout=5)
                time.sleep(0.05)

            def close(self):
                pass

        eng = self._bare()
        eng._omni = OkOmni()
        eng._omni_blocked = "stale block from a racing failure"
        eng.start_tts()
        self.assertTrue(any(e.get("type") == "tts_state" and e.get("engine") == "omnivoice" and e.get("state") == "ready" for e in events), events)
        self.assertIsNotNone(eng._omni)

        events.clear()
        SlowThenOkOmni.calls = 0
        server.OmniVoiceTTS = SlowThenOkOmni
        eng = self._bare()
        eng.start_tts()
        eng.start_tts()
        eng.start_tts()
        deadline = time.time() + 2
        while SlowThenOkOmni.calls < 1 and time.time() < deadline:
            time.sleep(0.02)
        time.sleep(0.1)
        self.assertEqual(SlowThenOkOmni.calls, 1)
        eng._omni_gen += 1
        eng._omni_loading = False
        time.sleep(0.2)

        events.clear()
        logs.clear()
        server.OmniVoiceTTS = OkOmni
        eng = self._bare()
        eng._omni_notice_shown = True
        eng._omni_blocked = "old"
        eng._omni_loading = True
        eng._omni_gen = 7
        eng._want_tts = True
        eng._load_omni_bg(7)
        self.assertIsNone(eng._omni_blocked)
        self.assertIsNotNone(eng._omni)
        self.assertTrue(any(e.get("type") == "notice" and "Ya cargó tu voz" in e.get("message", "") for e in events), events)
        self.assertTrue(any(e.get("type") == "tts_state" and e.get("state") == "ready" for e in events), events)

        events.clear()
        logs.clear()
        eng = self._bare()
        eng._omni_loading = True
        eng._omni_gen = 3
        eng._want_tts = True
        server.OmniVoiceTTS = OkOmni
        eng._omni_gen = 4
        eng._omni = OkOmni()
        eng._load_omni_bg(3)
        self.assertEqual(eng._omni_gen, 4)
        self.assertFalse(any(e.get("type") == "tts_state" and e.get("state") == "fallback" for e in events), events)
        self.assertTrue(any("stale-gen" in line for line in logs), logs)

        server.try_acquire_omni_lock = self._real_acquire
        server.release_omni_lock = self._real_release
        tmpdir = Path(tempfile.mkdtemp(prefix="capri-omni-lock-"))
        lock = tmpdir / ".omnivoice.lock"
        self.assertTrue(self._real_acquire(lock, wait_s=0.2, sleep_fn=lambda s: None))
        self.assertFalse(self._real_acquire(lock, wait_s=0.05, sleep_fn=lambda s: None))
        os.utime(lock, (time.time() - 200, time.time() - 200))
        self.assertTrue(self._real_acquire(lock, stale_s=120, wait_s=0.2, sleep_fn=lambda s: None))
        self._real_release(lock)

        events.clear()
        call_count = [0]

        def acquire_seq(*a, **k):
            call_count[0] += 1
            return call_count[0] > 1

        server.try_acquire_omni_lock = acquire_seq
        server.release_omni_lock = lambda *a, **k: None

        class SpeakOmni:
            def __init__(self, *args, **kwargs):
                pass

            def load(self, **kwargs):
                pass

            def speak(self, text, mood=None, language=None):
                return np.ones(1000, dtype=np.float32), 24000

            def close(self):
                pass

        server.OmniVoiceTTS = SpeakOmni
        eng = self._bare()
        eng._omni_loading = True
        eng._omni_gen = 1
        eng._want_tts = True
        eng._load_omni_bg(1)
        self.assertFalse(any(e.get("type") == "tts_state" and e.get("engine") == "kokoro" and e.get("state") == "ready" for e in events), events)
        self.assertIsNotNone(eng._omni)
        self.assertIsNone(eng._tts, "Kokoro was loaded as a stand-in for the clone")
        self.assertTrue(any(e.get("type") == "tts_state" and e.get("engine") == "omnivoice" and e.get("state") == "ready" for e in events), events)
        pcm, sr = eng._synth("hola choom")
        self.assertEqual(pcm.size, 1000)
        self.assertTrue(eng._last_tts_engine.startswith("omnivoice"), eng._last_tts_engine)

        events.clear()
        eng2 = self._bare()
        eng2._tts_lock = threading.Lock()
        eng2._synth_lock = threading.Lock()
        eng2._speak_q = Queue()
        eng2._prep_q = Queue()
        eng2._speak_stop = threading.Event()
        eng2._accept_speak = True
        eng2._synth_busy = False
        eng2._speak_gen = 0
        eng2._live_id = 0
        eng2._held_phrase = ""
        eng2._turns = {}
        eng2._last_tts_engine = ""
        eng2._apply_gain = lambda pcm: pcm
        eng2._out = None
        eng2._speaking = False
        eng2._session_tts = None
        eng2._omni_loading = True
        eng2._omni_gen = 1
        eng2._want_tts = True
        eng2._synth_thread = threading.Thread(target=eng2._synth_loop, daemon=True)
        eng2._synth_thread.start()

        eng2.arm_speak(1)
        eng2.enqueue_speak("espera que cargo mi voz", reply_id=1)
        eng2.flush_speak(1)
        eng2._omni = SpeakOmni()
        eng2._omni_loading = False
        eng2._announce_tts("omnivoice", "ready")
        t_dead = time.time() + 2
        while not eng2._prep_q.qsize() and time.time() < t_dead:
            time.sleep(0.02)
        self.assertGreater(eng2._prep_q.qsize(), 0, "reply finished before TTS ready was not spoken")
        self.assertTrue(eng2._last_tts_engine.startswith("omnivoice"), eng2._last_tts_engine)


if __name__ == "__main__":
    unittest.main()
