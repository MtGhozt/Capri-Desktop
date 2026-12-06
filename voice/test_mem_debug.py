"""CAPRI_VOICE_MEM RSS probe: off by default, logs when enabled."""
from __future__ import annotations

import importlib
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parent))


class MemDebugTests(unittest.TestCase):
    def test_log_rss_is_noop_when_flag_off(self):
        with patch.dict(os.environ, {"CAPRI_VOICE_MEM": "0"}, clear=False):
            import mem_debug
            importlib.reload(mem_debug)
            lines = []
            mem_debug.log_rss("interpreter-start", lines.append)
            self.assertEqual(lines, [])

    def test_log_rss_emits_when_flag_on(self):
        with patch.dict(os.environ, {"CAPRI_VOICE_MEM": "1"}, clear=False):
            import mem_debug
            importlib.reload(mem_debug)
            lines = []
            mem_debug.log_rss("whisper-load", lines.append)
            self.assertEqual(len(lines), 1)
            self.assertIn("mem rss_mb=", lines[0])
            self.assertIn("step=whisper-load", lines[0])
            self.assertGreaterEqual(mem_debug.rss_mb(), 1)

    def tearDown(self):
        # Leave the module matching the process env for other tests.
        import mem_debug
        importlib.reload(mem_debug)


if __name__ == "__main__":
    unittest.main()
