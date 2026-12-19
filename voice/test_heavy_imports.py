"""preload_torch then parallel imports still see torch.Tensor."""
from __future__ import annotations

import sys
import threading
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from heavy import import_torch, preload_torch


class HeavyImportTests(unittest.TestCase):
    def test_preload_torch_then_parallel_imports_still_see_torch_tensor(self):
        preload_torch()
        ok = []
        err = []

        def worker():
            try:
                torch = import_torch()
                ok.append(hasattr(torch, "Tensor"))
            except Exception as e:
                err.append(str(e))

        threads = [threading.Thread(target=worker) for _ in range(4)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        self.assertTrue(ok and all(ok) and not err, err)


if __name__ == "__main__":
    unittest.main()
