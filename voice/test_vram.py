"""VRAM budget helpers: LM Studio origin, loaded models, Gemma reserve."""
from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from vram import model_is_loaded, origin_from_base_url, usable_vram_mib


class VramTests(unittest.TestCase):
    def test_lm_studio_origin_strips_the_openai_v1_suffix(self):
        self.assertEqual(origin_from_base_url("http://localhost:1235/v1"), "http://localhost:1235")

    def test_only_counts_lm_studio_models_whose_state_is_loaded(self):
        self.assertFalse(model_is_loaded({"data": [{"id": "gemma", "state": "not-loaded"}]}))
        self.assertTrue(model_is_loaded({"data": [{"id": "gemma", "state": "loaded"}]}))
        self.assertFalse(model_is_loaded({"data": [{"id": "gemma"}]}))

    def test_reserves_gemma_vram_when_the_llm_is_not_loaded_yet(self):
        self.assertEqual(usable_vram_mib(6530, False), 2030)
        self.assertEqual(usable_vram_mib(1081, True), 1081)
        self.assertEqual(usable_vram_mib(6530, True), 6530)


if __name__ == "__main__":
    unittest.main()
