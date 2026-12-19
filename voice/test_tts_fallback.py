"""A GPU that cannot run OmniVoice must say it once and stay on Kokoro for the session."""
from __future__ import annotations

import sys
import threading
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import server
import tts


class TtsFallbackTests(unittest.TestCase):
    def setUp(self):
        self._saved = {
            name: getattr(server, name)
            for name in (
                "log", "free_vram_mib", "total_vram_mib", "OmniVoiceTTS", "load_kokoro",
                "try_acquire_omni_lock", "release_omni_lock",
            )
        }
        self.logs = []
        self.notices = []
        server.log = self.logs.append
        server.free_vram_mib = lambda: 1234
        server.total_vram_mib = lambda: 8192

        class FakeEngine:
            def close(self):
                pass

        class FakeOmni:
            calls = 0

            def __init__(self, *args, **kwargs):
                FakeOmni.calls += 1

            def load(self, **kwargs):
                raise tts.OmniVoiceUnavailable("omnivoice skipped GPU: vram 1730 MiB < 2000")

            def close(self):
                pass

        self.FakeOmni = FakeOmni
        server.OmniVoiceTTS = FakeOmni
        server.load_kokoro = lambda models, log, speed: FakeEngine()
        server.try_acquire_omni_lock = lambda *a, **k: True
        server.release_omni_lock = lambda *a, **k: None

    def tearDown(self):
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
        }
        eng._tts_lock = threading.Lock()
        eng._tts = None
        eng._omni = None
        eng._omni_loading = True
        eng._omni_blocked = None
        eng._omni_notice_shown = False
        eng._omni_gen = 1
        eng._want_tts = True
        eng._tts_state = ("off", "off")
        eng._tts_announced = False
        eng._vram_budget = lambda: (3000, 3000, False)
        eng.broadcast = self.notices.append
        return eng

    def test_gpu_failure_falls_back_to_kokoro_once_per_session(self):
        FakeOmni = self.FakeOmni
        logs = self.logs
        notices = self.notices
        eng = self._bare()
        eng._load_omni_bg(1)
        self.assertTrue(eng._omni_blocked, logs)
        self.assertEqual(
            [n["message"] for n in notices if n.get("type") == "notice"],
            ["La GPU no tiene memoria libre suficiente para clonar voz; uso la voz normal."],
        )
        self.assertIsNone(eng._omni)
        self.assertIsNotNone(eng._tts, "did not fall back to Kokoro")
        self.assertTrue(any("state=fallback" in line for line in logs), logs)

        eng.start_tts()
        eng.start_tts()
        self.assertEqual(FakeOmni.calls, 1, "OmniVoice was retried after a GPU failure")
        self.assertEqual(len([n for n in notices if n.get("type") == "notice"]), 1, "notice repeated")

        eng.stream = None
        eng.stream_needed = lambda: False
        eng.restart_stream = lambda: None
        eng.stop_speak = lambda: None
        eng._sleep_since = 0.0
        eng._mic_off_since = 0.0
        eng._cfg_ready = False
        eng.apply_cfg({"ttsRef": "ref/other.wav"})
        self.assertIsNone(eng._omni_blocked, "settings change kept the GPU block")
        self.assertFalse(eng._omni_notice_shown, "settings change kept the notice flag")


if __name__ == "__main__":
    unittest.main()
