"""Pure should_try_omnivoice + ensure_truststore scheduling."""
from __future__ import annotations

import builtins
import sys
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

sys.path.insert(0, str(Path(__file__).parent))
import heavy
import ssl_util


class ShouldTryOmnivoiceTests(unittest.TestCase):
    def test_false_when_blocked(self):
        self.assertFalse(heavy.should_try_omnivoice(
            "auto", blocked=True, has_nvidia=True, usable_mib=8000, has_ref=True,
        ))

    def test_false_without_nvidia(self):
        self.assertFalse(heavy.should_try_omnivoice(
            "omnivoice", blocked=False, has_nvidia=False, usable_mib=8000, has_ref=True,
        ))

    def test_false_when_usable_below_min(self):
        self.assertFalse(heavy.should_try_omnivoice(
            "auto", blocked=False, has_nvidia=True, usable_mib=1999, has_ref=True,
        ))

    def test_false_auto_without_ref(self):
        self.assertFalse(heavy.should_try_omnivoice(
            "auto", blocked=False, has_nvidia=True, usable_mib=8000, has_ref=False,
        ))

    def test_true_auto_with_ref_nvidia_vram(self):
        self.assertTrue(heavy.should_try_omnivoice(
            "auto", blocked=False, has_nvidia=True, usable_mib=2000, has_ref=True,
        ))

    def test_true_forced_omnivoice_ref_optional(self):
        self.assertTrue(heavy.should_try_omnivoice(
            "omnivoice", blocked=False, has_nvidia=True, usable_mib=4096, has_ref=False,
        ))

    def test_false_for_kokoro_kind(self):
        self.assertFalse(heavy.should_try_omnivoice(
            "kokoro", blocked=False, has_nvidia=True, usable_mib=8000, has_ref=True,
        ))


class PydubFfmpegWarningTests(unittest.TestCase):
    def test_filter_registered(self):
        heavy._suppress_pydub_ffmpeg_missing_warning()
        import warnings

        ok = any(
            action == "ignore"
            and category is RuntimeWarning
            and "pydub" in str(getattr(module, "pattern", module) or "")
            and "ffmpeg" in str(getattr(msg, "pattern", msg) or "")
            for action, msg, category, module, _ in warnings.filters
        )
        self.assertTrue(ok)


class EnsureTruststoreTests(unittest.TestCase):
    def setUp(self):
        self._scheduled = ssl_util._truststore_install_scheduled
        ssl_util._truststore_install_scheduled = False

    def tearDown(self):
        ssl_util._truststore_install_scheduled = self._scheduled

    def test_present_skips_install(self):
        fake = MagicMock()
        with patch.dict(sys.modules, {"truststore": fake}):
            with patch.object(ssl_util.threading, "Thread") as thread:
                self.assertTrue(ssl_util.ensure_truststore())
                thread.assert_not_called()

    def test_missing_schedules_pip_install(self):
        logs = []
        started = []
        real_import = builtins.__import__

        def boom(name, globals=None, locals=None, fromlist=(), level=0):
            if name == "truststore":
                raise ImportError("No module named 'truststore'")
            return real_import(name, globals, locals, fromlist, level)

        class FakeThread:
            def __init__(self, target=None, name=None, daemon=None):
                self.target = target
                started.append(name)

            def start(self):
                pass

        with patch.object(builtins, "__import__", boom):
            with patch.object(ssl_util.threading, "Thread", FakeThread):
                with patch.object(ssl_util.subprocess, "run") as run:
                    self.assertFalse(ssl_util.ensure_truststore(logs.append))
                    self.assertEqual(started, ["capri-truststore"])
                    self.assertFalse(ssl_util.ensure_truststore(logs.append))
                    self.assertEqual(started, ["capri-truststore"])
                    run.assert_not_called()


if __name__ == "__main__":
    unittest.main()
