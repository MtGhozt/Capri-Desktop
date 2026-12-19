"""Native DLL failures: classify, stop retrying, keep STT marked unavailable."""
from __future__ import annotations

import asyncio
import sys
import threading
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import server

WAKE_DLL = "DLL load failed while importing onnxruntime_pybind11_state: No se puede encontrar el módulo especificado."
STT_DLL = "Could not find module 'C:\\voice\\.venv\\Lib\\site-packages\\ctranslate2\\ctranslate2.dll' (or one of its dependencies). Try using the full path with constructor syntax."


class RuntimeTests(unittest.TestCase):
    def test_dll_errors_are_classified_as_a_missing_native_runtime(self):
        self.assertEqual(server.native_runtime_module(Exception(WAKE_DLL)), "onnxruntime_pybind11_state")
        self.assertEqual(server.native_runtime_module(FileNotFoundError(STT_DLL)), "ctranslate2.dll")
        self.assertIsNone(server.native_runtime_module(Exception("mic failed: device busy")))

    def test_wake_word_does_not_retry_a_dll_load_error(self):
        calls = []
        real_load = server.load_openwakeword
        real_sleep = server.time.sleep

        def boom():
            calls.append(1)
            raise Exception(WAKE_DLL)

        server.load_openwakeword = boom
        server.time.sleep = lambda s: None
        try:
            engine = server.Engine(asyncio.new_event_loop(), "test")
            engine.cfg["wakeModel"] = "hey_mycroft"
            ok = engine._load_wake()
            self.assertEqual(len(calls), 1)
            self.assertFalse(ok)
            self.assertEqual(engine.cfg["wakeMode"], "whisper")
            self.assertTrue(engine._runtime_reported)
        finally:
            server.load_openwakeword = real_load
            server.time.sleep = real_sleep

    def test_stt_load_failure_is_kept_not_raised_on_every_utterance(self):
        calls = []

        def boom():
            calls.append(1)
            raise FileNotFoundError(STT_DLL)

        engine = server.Engine(asyncio.new_event_loop(), "test")
        engine.cfg["wakeWord"] = False
        engine._vad = server.EnergyVAD()
        engine._load_whisper = boom
        engine.ensure_stt()
        engine.ensure_stt()
        with self.assertRaises(RuntimeError) as ctx:
            engine.transcribe(None)
        self.assertEqual(len(calls), 1)
        self.assertTrue(engine._stt_error)
        self.assertIn("ctranslate2", str(ctx.exception))

    def test_whisper_load_timeout_outlasts_a_slow_cpu_first_load(self):
        self.assertEqual(server.WHISPER_LOAD_S, 240)

    def test_warmup_already_in_progress_is_not_started_again(self):
        calls = []
        started = threading.Event()
        release = threading.Event()

        def slow():
            calls.append(1)
            started.set()
            release.wait(5)
            return object()

        engine = server.Engine(asyncio.new_event_loop(), "test")
        engine.cfg["wakeWord"] = False
        engine._vad = server.EnergyVAD()
        engine._load_whisper = slow
        worker = threading.Thread(target=engine.ensure_stt)
        worker.start()
        started.wait(2)
        engine.ensure_stt()
        self.assertEqual(len(calls), 1)
        release.set()
        worker.join(5)
        self.assertEqual(len(calls), 1)
        self.assertIsNotNone(engine._whisper)


if __name__ == "__main__":
    unittest.main()
