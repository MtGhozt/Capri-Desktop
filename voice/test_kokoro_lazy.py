"""Kokoro loads immediately when it is the chosen engine; stays lazy while OmniVoice is active."""
from __future__ import annotations

import sys
import threading
import time
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import server


class KokoroLazyTests(unittest.TestCase):
    def setUp(self):
        self._saved = {
            name: getattr(server, name)
            for name in (
                "log", "free_vram_mib", "total_vram_mib", "try_acquire_omni_lock",
                "release_omni_lock", "resolve_ref", "load_kokoro", "OmniVoiceTTS",
                "import_omnivoice", "preload_torch", "model_cached",
            )
        }
        self.logs = []
        self.events = []
        self.kokoro_loads = []
        server.log = self.logs.append
        server.free_vram_mib = lambda: 4096
        server.total_vram_mib = lambda: 8192
        server.try_acquire_omni_lock = lambda *a, **k: True
        server.release_omni_lock = lambda *a, **k: None
        server.resolve_ref = lambda *a, **k: (None, None)

        class FakeKokoro:
            def speak(self, text, mood=None, language=None):
                return __import__("numpy").ones(100, dtype="float32"), 24000

            def close(self):
                pass

        class SlowOmni:
            def __init__(self, *a, **k):
                pass

            def load(self, **k):
                time.sleep(0.3)

            def close(self):
                pass

        loads = self.kokoro_loads
        server.load_kokoro = lambda models, log, speed: loads.append(1) or FakeKokoro()
        server.OmniVoiceTTS = SlowOmni
        server.import_omnivoice = lambda *a, **k: (None, None, None)
        server.preload_torch = lambda log=None: True
        server.model_cached = lambda *a, **k: True
        try:
            server.OMNI_BLOCK_FILE.unlink(missing_ok=True)
        except Exception:
            pass

    def tearDown(self):
        for name, value in self._saved.items():
            setattr(server, name, value)
        try:
            server.OMNI_BLOCK_FILE.unlink(missing_ok=True)
        except Exception:
            pass

    def _bare(self, tts="auto", ref="ref/x.wav"):
        eng = server.Engine.__new__(server.Engine)
        eng.cfg = {
            "tts": tts, "ttsRef": ref, "ttsDesign": "voz", "ttsMoods": {},
            "ttsSpeed": 1.0, "ttsSteps": 16, "replyMode": "voice", "sleeping": False,
            "localLlm": False, "enabled": True, "inputDevice": None, "volume": 0.7,
        }
        eng._tts_lock = threading.Lock()
        eng._synth_lock = threading.Lock()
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
        eng._reply_mood = None
        eng._last_tts_engine = ""
        eng._vram_budget = lambda: (4000, 4000, False)
        eng.broadcast = self.events.append
        eng._set_download = lambda on: None
        return eng

    def test_kokoro_is_eager_only_when_it_is_the_main_engine(self):
        self.kokoro_loads.clear()
        self.events.clear()
        eng = self._bare("kokoro", None)
        eng.start_tts()
        self.assertEqual(self.kokoro_loads, [1])
        self.assertEqual(eng._tts_state, ("kokoro", "ready"))

        self.kokoro_loads.clear()
        self.events.clear()
        try:
            server.OMNI_BLOCK_FILE.unlink(missing_ok=True)
        except Exception:
            pass
        eng = self._bare("auto", "ref/my_ref.wav")
        eng.start_tts()
        self.assertTrue(eng._omni_loading is True or eng._tts_state[0] == "omnivoice", eng._tts_state)
        self.assertEqual(self.kokoro_loads, [], f"Kokoro loaded during Omni start: {self.kokoro_loads}")
        deadline = time.time() + 2
        while eng._omni_loading and time.time() < deadline:
            time.sleep(0.02)
        self.assertEqual(self.kokoro_loads, [], f"Kokoro loaded after Omni success: {self.kokoro_loads}")
        self.assertIsNotNone(eng._omni, "OmniVoice did not finish")


if __name__ == "__main__":
    unittest.main()
