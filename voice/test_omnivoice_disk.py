"""OmniVoice HF download: disk space pre-check and ENOSPC mapping."""
from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parent))

from omnivoice_cache import (
    OMNI_MIN_DISK_BYTES,
    boot_retry,
    check_omni_download_disk,
    choose_managed_hf_hub_cache,
    is_disk_block_reason,
    is_nospace_error,
    is_null_bytes_error,
    prepare_omnivoice_env,
)
import tts


def _omni_snap(hub: Path, name: str = "abc") -> None:
    snap = hub / "models--k2-fsa--OmniVoice" / "snapshots" / name
    snap.mkdir(parents=True)
    (snap / "config.json").write_text("{}", encoding="utf-8")


class DiskSpaceTests(unittest.TestCase):
    def test_is_nospace_maps_common_errors(self):
        self.assertTrue(is_nospace_error(OSError("Not enough free disk space")))
        self.assertTrue(is_nospace_error(RuntimeError("os error 112")))
        self.assertTrue(is_nospace_error(OSError(28, "ENOSPC")))
        self.assertFalse(is_nospace_error(ValueError("null bytes in source")))

    def test_null_byte_classifier_ignores_disk_full(self):
        self.assertFalse(is_null_bytes_error(RuntimeError("Not enough free disk space")))

    def test_check_skips_when_model_cached(self):
        logs = []
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            hub = root / "hf" / "hub"
            _omni_snap(hub)
            with patch("omnivoice_cache.shutil.disk_usage") as disk:
                disk.return_value = type("U", (), {"free": 1})()
                self.assertIsNone(check_omni_download_disk(root, logs.append, hub))
                disk.assert_not_called()

    def test_check_blocks_below_threshold(self):
        logs = []
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            hub = root / "hf" / "hub"
            with patch("omnivoice_cache.shutil.disk_usage") as disk:
                disk.return_value = type("U", (), {"free": OMNI_MIN_DISK_BYTES - 1})()
                tag = check_omni_download_disk(root, logs.append, hub)
            self.assertTrue(is_disk_block_reason(tag))
            self.assertTrue(any("disk check" in line for line in logs))

    def test_check_allows_above_threshold(self):
        logs = []
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            hub = root / "hf" / "hub"
            with patch("omnivoice_cache.shutil.disk_usage") as disk:
                disk.return_value = type("U", (), {"free": OMNI_MIN_DISK_BYTES})()
                self.assertIsNone(check_omni_download_disk(root, logs.append, hub))

    def test_fallback_message_has_drive_letter(self):
        drive = Path(tempfile.gettempdir()).drive or "C:"
        msg = tts.fallback_message(f"omnivoice disk:{drive}")
        self.assertIn(drive.upper(), msg)
        self.assertIn("3 GB", msg)

    def test_managed_hub_prefers_capri_when_complete(self):
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp) / "home"
            models = Path(tmp) / "voice" / "models"
            capri_hub = models / "hf" / "hub"
            user_hub = home / ".cache" / "huggingface" / "hub"
            _omni_snap(capri_hub, "capri")
            _omni_snap(user_hub, "user")
            with patch("omnivoice_cache.Path.home", return_value=home):
                chosen = choose_managed_hf_hub_cache(models)
            self.assertEqual(chosen, capri_hub.resolve())

    def test_managed_hub_reuses_user_cache_without_capri_copy(self):
        logs = []
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp) / "home"
            models = Path(tmp) / "voice" / "models"
            capri_hub = models / "hf" / "hub"
            user_hub = home / ".cache" / "huggingface" / "hub"
            _omni_snap(user_hub)
            os.environ.pop("HF_HOME", None)
            os.environ.pop("HF_HUB_CACHE", None)
            with patch("omnivoice_cache.Path.home", return_value=home):
                with patch("omnivoice_cache.shutil.disk_usage") as disk:
                    disk.return_value = type("U", (), {"free": 1})()
                    prepare_omnivoice_env(models, logs.append)
                    self.assertEqual(Path(os.environ["HF_HUB_CACHE"]).resolve(), user_hub.resolve())
                    self.assertIsNone(check_omni_download_disk(models, logs.append, user_hub))
                    disk.assert_not_called()
            self.assertTrue(any("omnivoice hf hub=" in line for line in logs))

    def test_managed_hub_neither_complete_runs_disk_check(self):
        logs = []
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp) / "home"
            models = Path(tmp) / "voice" / "models"
            capri_hub = models / "hf" / "hub"
            with patch("omnivoice_cache.Path.home", return_value=home):
                with patch("omnivoice_cache.shutil.disk_usage") as disk:
                    disk.return_value = type("U", (), {"free": OMNI_MIN_DISK_BYTES - 1})()
                    self.assertEqual(choose_managed_hf_hub_cache(models), capri_hub)
                    tag = check_omni_download_disk(models, logs.append, capri_hub)
            self.assertTrue(is_disk_block_reason(tag))

    def test_prepare_respects_user_hf_home(self):
        logs = []
        with tempfile.TemporaryDirectory() as tmp:
            custom = Path(tmp) / "my-hf"
            custom.mkdir()
            models = Path(tmp) / "models"
            os.environ["HF_HOME"] = str(custom)
            os.environ.pop("HF_HUB_CACHE", None)
            try:
                self.assertTrue(prepare_omnivoice_env(models, logs.append))
                self.assertEqual(os.environ["HF_HOME"], str(custom))
                self.assertNotIn("HF_HUB_CACHE", os.environ)
                self.assertFalse(any("omnivoice hf hub=" in line for line in logs))
            finally:
                os.environ.pop("HF_HOME", None)

    def test_boot_retry_maps_enospc(self):
        logs = []

        class Engine:
            models_dir = Path(".")

            def close(self):
                pass

            def log(self, message):
                logs.append(message)

            def _boot(self, *args, **kwargs):
                raise OSError("Not enough free disk space")

        with self.assertRaises(tts.OmniVoiceUnavailable) as ctx:
            boot_retry(
                Engine(),
                object(),
                object(),
                object(),
                "cuda:0",
                object(),
                "",
                False,
                False,
            )
        self.assertTrue(is_disk_block_reason(str(ctx.exception)))


class DiskSessionTests(unittest.TestCase):
    def test_disk_full_blocks_omnivoice_once_per_session_and_retries_after_reinstall(self):
        import threading
        import server
        import tts as tts_mod

        saved = {
            name: getattr(server, name)
            for name in (
                "log", "preload_torch", "free_vram_mib", "total_vram_mib",
                "OmniVoiceTTS", "load_kokoro", "try_acquire_omni_lock",
                "release_omni_lock", "import_omnivoice", "model_cached",
                "check_omni_download_disk",
            )
        }
        logs = []
        events = []
        try:
            server.OMNI_BLOCK_FILE.unlink(missing_ok=True)
        except Exception:
            pass
        server.log = logs.append
        server.preload_torch = lambda log: True
        server.free_vram_mib = lambda: 4000
        server.total_vram_mib = lambda: 8192

        class FakeEngine:
            def close(self):
                pass

        class FakeOmni:
            loads = 0

            def __init__(self, *args, **kwargs):
                pass

            def load(self, **kwargs):
                FakeOmni.loads += 1
                raise tts_mod.OmniVoiceUnavailable("omnivoice disk:C:")

            def close(self):
                pass

        server.OmniVoiceTTS = FakeOmni
        server.load_kokoro = lambda models, log, speed: FakeEngine()
        server.try_acquire_omni_lock = lambda *a, **k: True
        server.release_omni_lock = lambda *a, **k: None
        server.import_omnivoice = lambda *args, **kwargs: (object(), object(), object())
        server.model_cached = lambda hub, repo: False
        disk_checks = {"n": 0}

        def _check_disk(*args, **kwargs):
            disk_checks["n"] += 1
            return None if disk_checks["n"] == 1 else "omnivoice disk:C:"

        server.check_omni_download_disk = _check_disk

        def bare():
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
            eng.broadcast = events.append
            eng._announce_tts = lambda *args, **kwargs: None
            eng._set_download = lambda on: events.append({"type": "download", "on": on})
            return eng

        try:
            eng = bare()
            eng._load_omni_bg(1)
            self.assertTrue(eng._omni_blocked and server.is_disk_block_reason(eng._omni_blocked), eng._omni_blocked)
            self.assertFalse(server.OMNI_BLOCK_FILE.is_file(), "disk block must not persist to block file")
            notices = [e for e in events if e.get("type") == "notice"]
            self.assertEqual(len(notices), 1, notices)
            self.assertIn("C:", notices[0]["message"])
            self.assertIn("3 GB", notices[0]["message"])

            self.assertEqual(FakeOmni.loads, 1, "expected one failed OmniVoice load")
            eng.start_tts()
            eng.start_tts()
            self.assertEqual(FakeOmni.loads, 1, "OmniVoice retried after disk block")

            events.clear()
            server.check_omni_download_disk = lambda *a, **k: None
            disk_checks["n"] = 0
            eng._clear_omni_block()
            self.assertIsNone(eng._omni_blocked)
            self.assertFalse(eng._omni_notice_shown)
            eng._omni_blocked = "omnivoice disk:C:"
            if server.check_omni_download_disk(server.MODELS, server.log, server.MODELS / "hf" / "hub", server.OMNI_MODEL) is None:
                eng._clear_omni_block()
            self.assertIsNone(eng._omni_blocked, eng._omni_blocked)
        finally:
            for name, value in saved.items():
                setattr(server, name, value)
            try:
                server.OMNI_BLOCK_FILE.unlink(missing_ok=True)
            except Exception:
                pass


if __name__ == "__main__":
    unittest.main()
