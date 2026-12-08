"""Null-byte OmniVoice failures: classify the file, purge only our HF cache, once per 24h."""
from __future__ import annotations

import importlib.util
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parent))

from omnivoice_cache import (
    NULL_PURGE_WINDOW_S,
    boot_retry,
    classify_corrupt_path,
    failing_file_from_err,
    is_null_bytes_error,
    maybe_purge_hf_cache,
    null_purge_marker,
)

NOTICE = "Tu instalación de voz está dañada. Usá Reinstalar voz."


def _touch(path: Path, data: bytes = b"ok") -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return path


def _tree(root: Path) -> Path:
    models = root / "models"
    _touch(models / "hf" / "hub" / "models--k2-fsa--OmniVoice" / "snapshots" / "bad.py", b"\x00")
    _touch(models / "hf" / "modules" / "transformers_modules" / "bad.py", b"\x00")
    _touch(models / "hf" / "hub" / "models--other--Stay" / "keep.bin")
    _touch(models / "hf" / "datasets" / "keep.txt")
    _touch(models / "hf" / "keep-root.txt")
    _touch(models / "kokoro" / "keep.bin")
    _touch(root / ".venv" / "Lib" / "site-packages" / "omnivoice" / "stay.py")
    return models


class NullByteHelperTests(unittest.TestCase):
    def test_is_null_bytes_error(self):
        self.assertTrue(is_null_bytes_error(SyntaxError("source code string cannot contain null bytes")))
        self.assertTrue(is_null_bytes_error(ValueError("NULL BYTES in source")))
        self.assertFalse(is_null_bytes_error(RuntimeError("cuda oom")))
        self.assertFalse(is_null_bytes_error(ValueError("null")))

    def test_filename_attribute_wins(self):
        err = SyntaxError("source code string cannot contain null bytes")
        err.filename = r"C:\voice\models\hf\modules\bad.py"
        self.assertEqual(failing_file_from_err(err), err.filename)

    def test_import_finds_the_zero_filled_file_not_importlib(self):
        with tempfile.TemporaryDirectory() as tmp:
            bad = Path(tmp) / "bad.py"
            bad.write_bytes(b"\x00" * 8)
            spec = importlib.util.spec_from_file_location("capri_null_bad", bad)
            try:
                spec.loader.exec_module(importlib.util.module_from_spec(spec))
            except SyntaxError as err:
                found = failing_file_from_err(err)
            else:
                self.fail("zero-filled module imported")
        self.assertEqual(Path(found).resolve(), bad.resolve())
        self.assertNotIn("importlib", found)

    def test_last_frame_when_the_error_has_no_path(self):
        try:
            raise ValueError("plain")
        except ValueError as err:
            found = failing_file_from_err(err)
        self.assertTrue(found.endswith("test_omnivoice_cache.py"), found)

    def test_classify_hf_venv_other(self):
        with tempfile.TemporaryDirectory() as tmp:
            models = Path(tmp) / "voice" / "models"
            hf = models / "hf" / "modules" / "a.py"
            venv = models.parent / ".venv" / "Lib" / "a.py"
            other = models / "kokoro" / "a.py"
            self.assertEqual(classify_corrupt_path(hf, models), "hf")
            self.assertEqual(classify_corrupt_path(venv, models), "venv")
            self.assertEqual(classify_corrupt_path(other, models), "other")
            self.assertEqual(classify_corrupt_path(models / "hf-backup" / "a.py", models), "other")
            self.assertEqual(classify_corrupt_path("", models), "other")
            self.assertEqual(classify_corrupt_path(None, models), "other")


class PurgeTests(unittest.TestCase):
    def test_purges_only_omnivoice_hub_and_modules(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "voice"
            models = _tree(root)
            logs = []
            now = 1_700_000_000.0
            self.assertTrue(maybe_purge_hf_cache(models, logs.append, now=now))
            hf = models / "hf"
            self.assertFalse((hf / "hub" / "models--k2-fsa--OmniVoice").exists())
            self.assertFalse((hf / "modules").exists())
            self.assertTrue((hf / "hub" / "models--other--Stay" / "keep.bin").is_file())
            self.assertTrue((hf / "datasets" / "keep.txt").is_file())
            self.assertTrue((hf / "keep-root.txt").is_file())
            self.assertTrue((models / "kokoro" / "keep.bin").is_file())
            self.assertTrue((root / ".venv" / "Lib" / "site-packages" / "omnivoice" / "stay.py").is_file())
            self.assertEqual(logs, [f"omnivoice cache purged reason=null-bytes path={hf}"])
            self.assertEqual(float(null_purge_marker(models).read_text(encoding="utf-8")), now)

    def test_second_purge_inside_24h_is_skipped(self):
        with tempfile.TemporaryDirectory() as tmp:
            models = _tree(Path(tmp) / "voice")
            now = 1_700_000_000.0
            self.assertTrue(maybe_purge_hf_cache(models, lambda _m: None, now=now))
            _touch(models / "hf" / "hub" / "models--k2-fsa--OmniVoice" / "again.py")
            _touch(models / "hf" / "modules" / "again.py")
            logs = []
            self.assertFalse(maybe_purge_hf_cache(models, logs.append, now=now + 10))
            self.assertEqual(logs, [])
            self.assertTrue((models / "hf" / "modules" / "again.py").is_file())
            self.assertTrue((models / "hf" / "hub" / "models--k2-fsa--OmniVoice" / "again.py").is_file())
            self.assertTrue(maybe_purge_hf_cache(models, logs.append, now=now + NULL_PURGE_WINDOW_S))
            self.assertFalse((models / "hf" / "modules").exists())
            self.assertFalse((models / "hf" / "hub" / "models--k2-fsa--OmniVoice").exists())


def _torch():
    cuda = type("Cuda", (), {"is_available": staticmethod(lambda: True)})()
    return type("Torch", (), {"cuda": cuda, "float16": "f16", "float32": "f32"})()


class LoadHealTests(unittest.TestCase):
    def setUp(self):
        self._hf = os.environ.pop("HF_HOME", None)

    def tearDown(self):
        if self._hf is None:
            os.environ.pop("HF_HOME", None)
        else:
            os.environ["HF_HOME"] = self._hf

    def _open(self, models):
        import tts

        logs = []
        notices = []
        engine = tts.OmniVoiceTTS(models, logs.append, None, None, notice=notices.append)
        return engine, logs, notices

    def _load(self, engine, boot, *, allow_cpu, free_vram=4000):
        import tts

        with patch.object(tts, "import_omnivoice", return_value=(_torch(), object(), object())), \
             patch.object(tts, "cuda_arch_reason", return_value=None), \
             patch.object(engine, "_boot", side_effect=boot), \
             patch.object(engine, "warmup", return_value=0):
            engine.load(allow_cpu=allow_cpu, free_vram=free_vram)

    def test_gpu_null_bytes_in_hf_cache_purges_and_retries_once(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "voice"
            models = _tree(root)
            bad = models / "hf" / "modules" / "transformers_modules" / "bad.py"
            calls = []

            def boot(*_args):
                calls.append(_args[3])
                if len(calls) == 1:
                    err = SyntaxError("source code string cannot contain null bytes")
                    err.filename = str(bad)
                    raise err

            engine, logs, notices = self._open(models)
            self._load(engine, boot, allow_cpu=False)
            self.assertEqual(calls, ["cuda:0", "cuda:0"])
            self.assertFalse((models / "hf" / "modules").exists())
            self.assertTrue((models / "hf" / "hub" / "models--other--Stay" / "keep.bin").is_file())
            self.assertTrue((root / ".venv").is_dir())
            self.assertTrue(any(
                line == f"omnivoice load failed file={bad} err=source code string cannot contain null bytes (bad.py)"
                for line in logs
            ))
            self.assertTrue(any(line.startswith("omnivoice cache purged reason=null-bytes path=") for line in logs))
            self.assertEqual(notices, [])

    def test_venv_null_bytes_notifies_and_does_not_delete(self):
        import tts

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "voice"
            models = _tree(root)
            bad = root / ".venv" / "Lib" / "site-packages" / "omnivoice" / "stay.py"

            def boot(*_args):
                err = SyntaxError("source code string cannot contain null bytes")
                err.filename = str(bad)
                raise err

            engine, logs, notices = self._open(models)
            with self.assertRaises(tts.OmniVoiceUnavailable):
                self._load(engine, boot, allow_cpu=True)
            self.assertEqual(notices, [NOTICE])
            self.assertTrue(any(line == f"omnivoice venv file corrupt path={bad}" for line in logs))
            self.assertTrue(bad.is_file())
            self.assertTrue((models / "hf" / "modules").is_dir())
            self.assertFalse(null_purge_marker(models).exists())

    def test_custom_hf_home_is_not_purged(self):
        import tts

        with tempfile.TemporaryDirectory() as tmp:
            models = _tree(Path(tmp) / "voice")
            bad = models / "hf" / "modules" / "transformers_modules" / "bad.py"
            os.environ["HF_HOME"] = str(Path(tmp) / "custom-hf")

            def boot(*_args):
                err = SyntaxError("source code string cannot contain null bytes")
                err.filename = str(bad)
                raise err

            engine, logs, _notices = self._open(models)
            with self.assertRaises(tts.OmniVoiceUnavailable):
                self._load(engine, boot, allow_cpu=False)
            self.assertTrue((models / "hf" / "modules").is_dir())
            self.assertFalse(null_purge_marker(models).exists())
            self.assertTrue(any(line.startswith(f"omnivoice load failed file={bad} ") for line in logs))
            self.assertTrue(any(line.startswith("omnivoice GPU failed:") for line in logs))

    def test_cpu_boot_null_bytes_purges_after_gpu_failure(self):
        with tempfile.TemporaryDirectory() as tmp:
            models = _tree(Path(tmp) / "voice")
            bad = models / "hf" / "hub" / "models--k2-fsa--OmniVoice" / "snapshots" / "bad.py"
            seen = []

            def boot(*args):
                device = args[3]
                seen.append(device)
                if device.startswith("cuda"):
                    raise RuntimeError("gpu down")
                if seen.count("cpu") == 1:
                    err = SyntaxError("source code string cannot contain null bytes")
                    err.filename = str(bad)
                    raise err

            engine, logs, _notices = self._open(models)
            self._load(engine, boot, allow_cpu=True)
            self.assertEqual(seen, ["cuda:0", "cpu", "cpu"])
            self.assertFalse((models / "hf" / "hub" / "models--k2-fsa--OmniVoice").exists())
            self.assertFalse((models / "hf" / "modules").exists())
            self.assertTrue((models / "hf" / "hub" / "models--other--Stay" / "keep.bin").is_file())
            self.assertTrue((models / "kokoro" / "keep.bin").is_file())
            self.assertTrue(any(
                line == f"omnivoice load failed file={bad} err=source code string cannot contain null bytes (bad.py)"
                for line in logs
            ))

    def test_boot_retry_does_not_loop_when_the_retry_is_still_corrupt(self):
        with tempfile.TemporaryDirectory() as tmp:
            models = _tree(Path(tmp) / "voice")
            bad = models / "hf" / "modules" / "transformers_modules" / "bad.py"
            calls = {"n": 0}

            class Engine:
                models_dir = models

                def __init__(self):
                    self.logs = []

                def log(self, message):
                    self.logs.append(message)

                def notice(self, _message):
                    raise AssertionError("notice")

                def close(self):
                    return None

                def _boot(self, *_args):
                    calls["n"] += 1
                    err = ValueError("source code string cannot contain null bytes")
                    err.filename = str(bad)
                    raise err

            engine = Engine()
            err = boot_retry(engine, object(), object(), object(), "cuda:0", "f16", "", False, False)
            self.assertEqual(calls["n"], 2)
            self.assertIsInstance(err, ValueError)
            self.assertEqual(sum(line.startswith("omnivoice cache purged ") for line in engine.logs), 1)
            self.assertFalse((models / "hf" / "modules").exists())

    def test_triton_kernels_import_retries_without_purge(self):
        """Missing triton inside a hub kernels repo retries once with kernels off. Not a null-byte purge."""
        os.environ.pop("HF_HUB_CACHE", None)
        os.environ.pop("USE_HUB_KERNELS", None)
        import huggingface_hub.constants as hf_const

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "voice"
            models = _tree(root)
            kernel_py = (
                Path(tmp) / "kernels--kernels-community--liger-kernels"
                / "snapshots" / "hash" / "build" / "torch-cuda" / "__init__.py"
            )
            kernel_py.parent.mkdir(parents=True)
            kernel_py.write_text("raise ModuleNotFoundError(\"No module named 'triton'\")\n", encoding="utf-8")
            code = compile(kernel_py.read_text(encoding="utf-8"), str(kernel_py), "exec")
            calls = []

            def boot(*_args):
                calls.append(os.environ.get("USE_HUB_KERNELS"))
                if len(calls) == 1:
                    os.environ["USE_HUB_KERNELS"] = "YES"
                    exec(code, {})

            engine, logs, notices = self._open(models)
            self._load(engine, boot, allow_cpu=False)
            failed = [line for line in logs if line.startswith("omnivoice load failed")]
            self.assertEqual(calls, ["0", "0"])
            self.assertEqual(len(failed), 1)
            self.assertIn("No module named 'triton'", failed[0])
            self.assertIn("kernels--", failed[0])
            self.assertFalse(any(line.startswith("omnivoice cache purged ") for line in logs))
            self.assertFalse(any(line.startswith("omnivoice GPU failed") for line in logs))
            self.assertEqual(notices, [])
            self.assertTrue((models / "hf" / "modules").is_dir())
            self.assertFalse(null_purge_marker(models).exists())
            self.assertEqual(os.environ.get("HF_HUB_CACHE"), str(models / "hf" / "hub"))
            self.assertEqual(hf_const.HF_HUB_CACHE, str(models / "hf" / "hub"))
            self.assertEqual(os.environ.get("USE_HUB_KERNELS"), "0")


if __name__ == "__main__":
    unittest.main()
