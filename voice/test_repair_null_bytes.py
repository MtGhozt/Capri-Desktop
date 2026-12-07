"""Null-byte .py scan before voice reinstall."""
from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock

sys.path.insert(0, str(Path(__file__).parent))

from omnivoice_cache import purge_hf_omnivoice_trees
from repair_null_bytes import (
    dist_specs_for_files,
    has_null_bytes,
    run_repair,
    scan_corrupt_py,
)


def _touch(path: Path, data: bytes = b"ok\n") -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return path


class ScanTests(unittest.TestCase):
    def test_detects_null_byte_py(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            bad = _touch(root / "x.py", b"\x00")
            good = _touch(root / "y.py", b"print(1)\n")
            self.assertTrue(has_null_bytes(bad))
            self.assertFalse(has_null_bytes(good))

    def test_scan_finds_only_corrupt_under_voice_tree(self):
        with tempfile.TemporaryDirectory() as tmp:
            voice = Path(tmp) / "voice"
            site = voice / ".venv" / "Lib" / "site-packages"
            hf = voice / "models" / "hf"
            bad_venv = _touch(site / "pkg" / "bad.py", b"\x00")
            _touch(site / "pkg" / "good.py")
            bad_hf = _touch(hf / "hub" / "models--k2-fsa--OmniVoice" / "bad.py", b"\x00\xff")
            _touch(hf / "datasets" / "ok.py")
            venv_hits, hf_hits = scan_corrupt_py(voice)
            self.assertEqual(venv_hits, [bad_venv])
            self.assertEqual(hf_hits, [bad_hf])

    def test_reinstall_purge_ignores_marker(self):
        with tempfile.TemporaryDirectory() as tmp:
            voice = Path(tmp) / "voice"
            models = voice / "models"
            hf = models / "hf"
            _touch(hf / "hub" / "models--k2-fsa--OmniVoice" / "snap" / "bad.py", b"\x00")
            _touch(hf / "modules" / "bad.py", b"\x00")
            _touch(hf / ".omnivoice-null-purge", b"9999999999\n")
            logs = []
            self.assertTrue(purge_hf_omnivoice_trees(models, logs.append))
            self.assertFalse((hf / "hub" / "models--k2-fsa--OmniVoice").exists())
            self.assertFalse((hf / "modules").exists())
            self.assertTrue(any("reinstall-repair" in line for line in logs))

    def test_dist_mapping_maps_known_package(self):
        with tempfile.TemporaryDirectory() as tmp:
            site = Path(tmp) / "site-packages"
            corrupt = _touch(site / "fakepkg" / "__init__.py", b"\x00")
            dist_info = site / "fakepkg-1.0.0.dist-info"
            dist_info.mkdir(parents=True)
            (dist_info / "METADATA").write_text("Name: fakepkg\nVersion: 1.0.0\n", encoding="utf-8")
            (dist_info / "RECORD").write_text("fakepkg/__init__.py,,\n", encoding="utf-8")
            specs, unmapped = dist_specs_for_files([corrupt], site)
            self.assertEqual(specs, ["fakepkg==1.0.0"])
            self.assertEqual(unmapped, [])

    def test_unmapped_venv_files_fail_repair(self):
        with tempfile.TemporaryDirectory() as tmp:
            voice = Path(tmp) / "voice"
            site = voice / ".venv" / "Lib" / "site-packages"
            _touch(voice / ".venv" / "Scripts" / "python.exe", b"")
            orphan = _touch(site / "orphan" / "bad.py", b"\x00")
            code = run_repair(voice, pip_runner=MagicMock())
            self.assertEqual(code, 1)
            self.assertTrue(orphan.is_file())


if __name__ == "__main__":
    unittest.main()