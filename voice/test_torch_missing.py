"""A voice folder without torch must not retry OmniVoice or announce a download."""
from __future__ import annotations

import sys
import threading
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import server


class TorchMissingTests(unittest.TestCase):
    def setUp(self):
        self._saved = {
            name: getattr(server, name)
            for name in (
                "log", "free_vram_mib", "total_vram_mib", "OMNI_BLOCK_FILE",
                "import_omnivoice", "OmniVoiceTTS", "load_kokoro",
                "try_acquire_omni_lock", "release_omni_lock", "resolve_ref",
            )
        }
        self.logs = []
        self.events = []
        server.log = self.logs.append
        server.free_vram_mib = lambda: 1234
        server.total_vram_mib = lambda: 8192
        server.OMNI_BLOCK_FILE = server.MODELS / ".omni_blocked_test_torch"
        try:
            server.OMNI_BLOCK_FILE.unlink(missing_ok=True)
        except Exception:
            pass

        def no_torch(*args, **kwargs):
            raise ModuleNotFoundError("No module named 'torch'")

        server.import_omnivoice = no_torch

        class FakeOmni:
            calls = 0

            def __init__(self, *args, **kwargs):
                FakeOmni.calls += 1

            def load(self, **kwargs):
                raise AssertionError("load() must not run without torch")

            def close(self):
                pass

        class FakeKokoro:
            def speak(self, text, mood=None, language=None):
                return np.ones(800, dtype=np.float32), 24000

            def close(self):
                pass

        self.FakeOmni = FakeOmni
        server.OmniVoiceTTS = FakeOmni
        server.load_kokoro = lambda models, log, speed: FakeKokoro()
        server.try_acquire_omni_lock = lambda *a, **k: True
        server.release_omni_lock = lambda *a, **k: None
        server.resolve_ref = lambda *a, **k: (None, None)

    def tearDown(self):
        try:
            server.OMNI_BLOCK_FILE.unlink(missing_ok=True)
        except Exception:
            pass
        for name, value in self._saved.items():
            setattr(server, name, value)

    def _bare(self):
        eng = server.Engine.__new__(server.Engine)
        eng.cfg = {
            "tts": "auto",
            "ttsRef": "ref/my_ref.wav",
            "ttsDesign": "voz femenina",
            "ttsMoods": {},
            "ttsSpeed": 1.0,
            "ttsSteps": 16,
            "replyMode": "voice",
            "sleeping": False,
            "localLlm": False,
            "enabled": True,
            "inputDevice": None,
            "muted": False,
            "volume": 0.7,
        }
        eng._tts_lock = threading.Lock()
        eng._synth_lock = threading.Lock()
        eng._tts = None
        eng._omni = None
        eng._omni_loading = True
        eng._omni_blocked = None
        eng._omni_notice_shown = False
        eng._omni_gen = 1
        eng._want_tts = True
        eng._tts_state = ("off", "off")
        eng._tts_announced = False
        eng._downloads = 0
        eng._session_tts = None
        eng._reply_mood = None
        eng._last_tts_engine = ""
        eng._vram_budget = lambda: (3000, 3000, False)
        events = self.events
        eng.broadcast = events.append
        eng._set_download = lambda on: events.append({"type": "download", "on": on})
        return eng

    def test_missing_torch_blocks_omnivoice_once_with_no_download_or_retries(self):
        FakeOmni = self.FakeOmni
        events = self.events
        logs = self.logs

        eng = self._bare()
        eng._load_omni_bg(1)
        self.assertTrue(eng._omni_blocked, logs)
        self.assertFalse(eng._omni_loading, "loading flag stuck after torch miss")
        notices = [e for e in events if e.get("type") == "notice"]
        self.assertEqual(len(notices), 1, events)
        self.assertIn("OmniVoice", notices[0]["message"])
        self.assertIn("NVIDIA", notices[0]["message"])
        self.assertFalse([e for e in events if e.get("type") == "download"], "announced Descargando without torch")
        self.assertIsNotNone(eng._tts, "did not fall back to Kokoro")
        self.assertTrue(server.OMNI_BLOCK_FILE.is_file(), "block file missing")

        events.clear()
        FakeOmni.calls = 0
        eng2 = self._bare()
        eng2._omni_loading = False
        eng2._omni_blocked = None
        eng2._omni_notice_shown = False
        eng2._omni_gen = 0
        eng2.start_tts()
        eng2.start_tts()
        self.assertEqual(FakeOmni.calls, 0, "OmniVoice was retried after restart with block file")
        self.assertEqual(eng2._tts_state, ("kokoro", "fallback"))
        loading = [e for e in events if e.get("type") == "tts_state" and e.get("state") == "loading"]
        self.assertFalse(loading, "UI stuck on Cargando voz after restart")
        self.assertEqual(len([e for e in events if e.get("type") == "notice"]), 1, events)

        events.clear()
        logs.clear()
        eng3 = self._bare()
        eng3._omni_loading = True
        eng3._omni = None
        eng3._omni_blocked = None
        eng3._tts = None
        pcm, sr = eng3._synth("hola choom")
        self.assertEqual(pcm.size, 0, (pcm.size, sr))
        self.assertIsNone(eng3._tts, "Kokoro must not load while OmniVoice is still loading")
        self.assertEqual(eng3._last_tts_engine, "")

        events.clear()
        eng3._live_id = 7
        eng3._accept_speak = True
        eng3._speak_gen = 1
        eng3._finish_empty_synth(7, "no-engine")
        kinds = [e.get("type") for e in events]
        self.assertEqual(kinds, ["talking", "talking_done"], events)
        self.assertTrue(events[1].get("empty"))

        events.clear()
        logs.clear()
        eng4 = self._bare()
        eng4._omni_loading = False
        eng4._omni_blocked = "No module named 'torch'"
        eng4.stream = None
        eng4.restart_stream = lambda: None
        eng4.cfg["sleeping"] = True
        eng4.apply_cfg({"sleeping": False, "replyMode": "voice"})
        self.assertFalse(eng4.cfg.get("sleeping"))
        self.assertEqual(eng4._tts_state[0], "kokoro")
        self.assertFalse(any(e.get("engine") == "off" and e.get("reason") == "sleeping" for e in events), events)

        try:
            server.OMNI_BLOCK_FILE.unlink(missing_ok=True)
        except Exception:
            pass
        events.clear()
        logs.clear()
        FakeOmni.calls = 0
        eng5 = self._bare()
        eng5.cfg["ttsRef"] = None
        eng5._omni_loading = False
        eng5._omni_gen = 0
        eng5.start_tts()
        self.assertEqual(eng5._tts_state, ("kokoro", "ready"))
        self.assertEqual(FakeOmni.calls, 0, "OmniVoice attempted without clone ref")
        self.assertFalse([e for e in events if e.get("type") == "notice"], events)
        self.assertFalse([e for e in events if e.get("type") == "tts_state" and e.get("state") == "loading"], events)
        self.assertFalse([line for line in logs if "omnivoice" in line and "skip" not in line], logs)
        self.assertFalse(server.OMNI_BLOCK_FILE.is_file(), "block file written on a light install")
        self.assertIsNotNone(eng5._tts, "Kokoro not loaded")
        self.assertFalse(eng5._omni_loading, "a load was spawned without trying Omni")


if __name__ == "__main__":
    unittest.main()
