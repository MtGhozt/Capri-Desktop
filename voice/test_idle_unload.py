"""Idle unload: silent/folded/muted release OmniVoice, Kokoro, and Whisper."""
from __future__ import annotations

import sys
import threading
import time
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import server
from stt_idle import run_mic_test, stt_unload_reason


class IdleUnloadTests(unittest.TestCase):
    def setUp(self):
        self._saved = {
            name: getattr(server, name)
            for name in ("log", "free_vram_mib", "release_memory")
        }
        self.logs = []
        self.released = []
        server.log = self.logs.append
        server.free_vram_mib = lambda: 1234
        server.release_memory = lambda: self.released.append(1)

    def tearDown(self):
        for name, value in self._saved.items():
            setattr(server, name, value)

    def _bare(self):
        eng = server.Engine.__new__(server.Engine)
        eng.cfg = {
            "ttsIdleUnloadMin": 10,
            "sttIdleUnloadMin": 10,
            "sleeping": False,
            "enabled": True,
            "replyMode": "voice",
            "tts": "auto",
            "ttsSteps": 16,
        }
        eng._tts_lock = threading.Lock()
        eng._stt_lock = threading.Lock()
        eng._omni = None
        eng._tts = None
        eng._omni_loading = False
        eng._omni_blocked = None
        eng._omni_notice_shown = False
        eng._omni_gen = 0
        eng._want_tts = True
        eng._session_tts = None
        eng._whisper = None
        eng._sleep_since = 0.0
        eng._mic_off_since = 0.0
        eng._cfg_ready = False
        return eng

    def _unload_lines(self):
        return [line for line in self.logs if line.startswith("tts unloaded")]

    def test_sidecar_releases_engines_when_silent_folded_or_muted(self):
        class FakeEngine:
            def __init__(self, name):
                self.name = name
                self.closed = False

            def close(self):
                self.closed = True

        self.assertEqual(server.idle_unload_seconds(0), 0)
        self.assertEqual(server.idle_unload_seconds(10), 600)
        self.assertEqual(server.idle_unload_seconds("2.5"), 150)
        self.assertEqual(server.idle_unload_seconds(None), 600)
        self.assertEqual(server.idle_unload_seconds("nope"), 600)

        eng = self._bare()
        omni, kokoro = FakeEngine("omni"), FakeEngine("kokoro")
        eng._omni, eng._tts = omni, kokoro
        eng._drop_tts("replyMode=blips")
        self.assertTrue(omni.closed and kokoro.closed, "engines were not closed")
        self.assertIsNone(eng._omni)
        self.assertIsNone(eng._tts)
        self.assertTrue(self.released, "release_memory was not called")
        self.assertEqual(self._unload_lines(), ["tts unloaded reason=replyMode=blips vram_free=1234"])
        eng._drop_tts("replyMode=blips")
        self.assertEqual(len(self._unload_lines()), 1, "unload was logged twice: %r" % self.logs)

        self.logs.clear()
        self.released.clear()
        eng = self._bare()
        eng.restart_stream = lambda: None
        eng._omni = FakeEngine("omni")
        eng._tts = FakeEngine("kokoro")
        eng.apply_cfg({"enabled": False, "replyMode": "silent"})
        self.assertIsNone(eng._omni)
        self.assertIsNone(eng._tts)
        self.assertFalse(eng._want_tts, "late load was not cancelled")
        self.assertGreater(eng._mic_off_since, 0, "muted timer did not start")
        self.assertEqual(self._unload_lines(), ["tts unloaded reason=replyMode=silent vram_free=1234"])

        eng.apply_cfg({"enabled": True, "sleeping": False, "replyMode": "voice"})
        self.assertEqual(eng._mic_off_since, 0.0, "muted timer did not reset")
        self.assertEqual(eng._sleep_since, 0.0, "sleep timer did not reset")

        self.logs.clear()
        self.released.clear()
        eng = self._bare()
        eng._omni = FakeEngine("omni")
        eng._sleep_since = time.monotonic() - 60
        eng._maybe_unload_idle()
        self.assertIsNotNone(eng._omni, "unloaded before the limit")
        eng._sleep_since = time.monotonic() - 11 * 60
        eng._maybe_unload_idle()
        self.assertIsNone(eng._omni, "DORMANT idle kept OmniVoice")
        self.assertFalse(eng._want_tts, "late load was not cancelled")
        self.assertEqual(self._unload_lines(), ["tts unloaded reason=dormant-idle vram_free=1234"])

        eng = self._bare()
        eng.cfg["ttsIdleUnloadMin"] = 0
        eng._omni = FakeEngine("omni")
        eng._sleep_since = time.monotonic() - 60 * 60
        eng._maybe_unload_idle()
        self.assertIsNotNone(eng._omni, "0 minutes should keep OmniVoice")

        self.logs.clear()
        self.released.clear()
        eng = self._bare()
        eng._whisper = object()
        eng._mic_off_since = time.monotonic() - 60
        eng._maybe_unload_idle()
        self.assertIsNotNone(eng._whisper, "Whisper unloaded too early")
        eng._mic_off_since = time.monotonic() - 11 * 60
        eng._maybe_unload_idle()
        self.assertIsNone(eng._whisper, "muted idle kept Whisper")
        self.assertTrue(any(line.startswith("stt unloaded reason=mic-idle vram_free=") for line in self.logs), self.logs)

        self.logs.clear()
        announced = []
        eng = self._bare()
        eng.cfg["sleeping"] = True
        eng._announce_tts = lambda *args: announced.append(args)
        eng.start_tts()
        self.assertEqual(announced, [("off", "off")])
        self.assertFalse(eng._omni_loading, "a load was started while folded")
        self.assertTrue(any(line.startswith("tts engine=off reason=sleeping") for line in self.logs), self.logs)

        started = []
        eng = self._bare()
        eng.cfg["sleeping"] = True
        eng._want_tts = False
        eng.stream = None
        eng.restart_stream = lambda: None
        eng.start_tts = lambda: started.append("start")
        eng.apply_cfg({"sleeping": False})
        self.assertEqual(started, ["start"])

        class Seg:
            def __init__(self, text):
                self.text = text

        class Whisper:
            def transcribe(self, audio, **kwargs):
                self.seen = kwargs
                return [Seg(" hola "), Seg("choom ")], {}

        eng = self._bare()
        whisper = Whisper()
        eng._whisper = whisper
        eng._stt_beam = 5
        eng.ensure_stt = lambda: None
        text = eng.transcribe(np.zeros(8, dtype=np.float32))
        self.assertEqual(text, "hola choom")
        self.assertEqual(whisper.seen["beam_size"], 5)

        self.assertEqual(stt_unload_reason(1000, 600, 0, 500), "")
        self.assertEqual(stt_unload_reason(1000, 600, 0, 399), "stt-idle")
        self.assertEqual(stt_unload_reason(1000, 600, 0, 0), "")
        self.assertEqual(stt_unload_reason(1000, 600, 0, 100, busy=True), "")
        self.assertEqual(stt_unload_reason(1000, 600, 0, 100, wake_needs_whisper=True), "")
        self.assertEqual(stt_unload_reason(1000, 0, 0, 1), "")
        self.assertEqual(stt_unload_reason(1000, 600, 300, 999), "mic-idle")

        self.logs.clear()
        self.released.clear()
        eng = self._bare()
        eng.cfg["wakeWord"] = True
        eng._wake = object()
        eng._whisper = object()
        eng._stt_used_at = time.monotonic() - 11 * 60
        eng._maybe_unload_idle()
        self.assertIsNone(eng._whisper, "idle STT kept Whisper")
        self.assertTrue(any(line.startswith("stt unloaded reason=stt-idle vram_free=") for line in self.logs), self.logs)

        for tweak in ("nowake", "capturing", "recent"):
            eng = self._bare()
            eng.cfg["wakeWord"] = True
            eng._wake = None if tweak == "nowake" else object()
            eng._whisper = object()
            eng._stt_used_at = time.monotonic() - (60 if tweak == "recent" else 11 * 60)
            eng.capturing = tweak == "capturing"
            eng._maybe_unload_idle()
            self.assertIsNotNone(eng._whisper, tweak)

        self.logs.clear()
        eng = self._bare()
        eng.cfg["wakeWord"] = True
        eng._wake = object()
        eng._vad = object()
        eng._stt_error = ""
        eng._stt_loading = False
        eng._stt_idle = True
        loaded = []
        eng._load_whisper = lambda: loaded.append(1) or "whisper"
        eng.ensure_stt(True)
        self.assertIsNone(eng._whisper)
        self.assertFalse(loaded, "passive ensure reloaded Whisper")
        eng.ensure_stt()
        self.assertEqual(eng._whisper, "whisper")
        self.assertEqual(loaded, [1])
        self.assertIn("stt reload after idle", self.logs)
        self.assertFalse(eng._stt_idle)
        self.assertGreater(eng._stt_used_at, 0)

        eng = self._bare()
        self.assertEqual(run_mic_test(eng, 0.01)["error"], "mic-off")
        eng.stream = object()
        eng.capturing = True
        self.assertEqual(run_mic_test(eng, 0.01)["error"], "busy")
        eng.capturing = False
        heard = []
        eng.transcribe = lambda audio: heard.append(audio.size) or " hola capri "

        def feed():
            while getattr(eng, "_test_buf", None) is None:
                time.sleep(0.005)
            for _ in range(4):
                eng._test_buf.append(np.full(4000, 0.1, dtype=np.float32))

        threading.Thread(target=feed, daemon=True).start()
        result = run_mic_test(eng, 0.3)
        self.assertTrue(result["ok"])
        self.assertEqual(result["text"], "hola capri")
        self.assertGreater(result["level"], 0.05)
        self.assertEqual(heard, [16000])
        self.assertIsNone(eng._test_buf)
        self.assertEqual(run_mic_test(eng, 0.05)["error"], "no-audio", "silence with no chunks")


if __name__ == "__main__":
    unittest.main()
