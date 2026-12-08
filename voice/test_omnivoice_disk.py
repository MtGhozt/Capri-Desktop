"""OmniVoice HF download: disk space pre-check and ENOSPC mapping."""
from __future__ import annotations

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
    is_disk_block_reason,
    is_nospace_error,
    is_null_bytes_error,
)
import tts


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
            snap = hub / "models--k2-fsa--OmniVoice" / "snapshots" / "abc"
            snap.mkdir(parents=True)
            (snap / "config.json").write_text("{}", encoding="utf-8")
            with patch("omnivoice_cache.shutil.disk_usage") as disk:
                disk.return_value = type("U", (), {"free": 1})()
                self.assertIsNone(check_omni_download_disk(root, logs.append, hub))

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