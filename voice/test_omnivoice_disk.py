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
        self.assertIn("~3 GB", msg)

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


if __name__ == "__main__":
    unittest.main()