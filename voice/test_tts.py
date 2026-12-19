"""TTS helpers: ref cache, design mode, steps, PCM, moods, CUDA arch, fallback."""
from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import tts
from tts import (
    DEFAULT_TTS_DESIGN,
    OmniVoiceTTS,
    cuda_arch_reason,
    design_instruct,
    fallback_message,
    normalize_pcm,
    pick_mood_prompt,
    ref_cache_key,
    resolve_ref,
    tts_steps,
    verify_ref_transcript,
)


class _Cuda:
    def __init__(self, available, cap=None, arch=None):
        self._available = available
        self._cap = cap
        self._arch = arch or []

    def is_available(self):
        return self._available

    def get_device_capability(self, n=0):
        return self._cap

    def get_arch_list(self):
        return self._arch


class _Torch:
    def __init__(self, cuda):
        self.cuda = cuda


class TtsHelperTests(unittest.TestCase):
    def test_ref_cache_key_changes_when_wav_or_transcript_changes(self):
        with tempfile.TemporaryDirectory() as tmp:
            wav = Path(tmp) / "capri_ref_short.wav"
            txt = Path(tmp) / "capri_ref_short.txt"
            wav.write_bytes(b"wav-a")
            txt.write_text("hola", encoding="utf-8")
            a = ref_cache_key(wav, txt)
            txt.write_text("chau", encoding="utf-8")
            b = ref_cache_key(wav, txt)
            wav.write_bytes(b"wav-b")
            txt.write_text("hola", encoding="utf-8")
            c = ref_cache_key(wav, txt)
        self.assertRegex(a, r"^[0-9a-f]{16}$")
        self.assertNotEqual(a, b)
        self.assertNotEqual(a, c)
        self.assertNotEqual(b, c)

    def test_tts_ref_null_resolves_to_design_mode(self):
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp)
            self.assertEqual(resolve_ref(d, None), (None, None))
            self.assertEqual(resolve_ref(d, ""), (None, None))
        self.assertRegex(design_instruct(None), r"female")
        designed = design_instruct(DEFAULT_TTS_DESIGN)
        self.assertRegex(designed, r"female")
        self.assertRegex(designed, r"young adult")

    def test_clamps_omnivoice_diffusion_steps(self):
        self.assertEqual(tts_steps(None), 16)
        self.assertEqual(tts_steps(12), 12)
        self.assertEqual(tts_steps(3), 8)
        self.assertEqual(tts_steps(99), 32)

    def test_normalizes_pcm_peak_to_about_minus_1_dbfs(self):
        x = normalize_pcm(np.array([0.1, -0.2, 0.05], dtype=np.float32))
        self.assertEqual(round(float(np.max(np.abs(x))), 4), 0.8913)

    def test_missing_mood_prompt_falls_back_to_playful_default(self):
        prompts = {"burla": "B", "seria": "S"}
        self.assertEqual(pick_mood_prompt("burla", prompts, "DEFAULT"), ("B", "burla"))
        self.assertEqual(pick_mood_prompt("emocion", prompts, "DEFAULT"), ("DEFAULT", "playful"))
        self.assertEqual(pick_mood_prompt(None, prompts, "DEFAULT"), ("DEFAULT", "playful"))
        self.assertEqual(pick_mood_prompt("seria", {}, "DEFAULT"), ("DEFAULT", "playful"))

    def test_reference_transcripts_read_utf8_bom_and_cp1252(self):
        with tempfile.TemporaryDirectory() as tmp:
            txt = Path(tmp) / "ref.txt"
            txt.write_bytes(b"\xef\xbb\xbf" + "Hola ñandú".encode("utf-8"))
            self.assertEqual(verify_ref_transcript(txt, lambda m: None, "test"), "Hola ñandú")
            txt.write_bytes("Hola ñandú".encode("latin1"))
            self.assertEqual(verify_ref_transcript(txt, lambda m: None, "test"), "Hola ñandú")

    def test_missing_clone_transcript_says_it_fell_back_to_voice_design(self):
        with tempfile.TemporaryDirectory() as tmp:
            wav = Path(tmp) / "ref.wav"
            wav.write_bytes(b"RIFF")
            seen = []
            real = tts.import_omnivoice
            tts.import_omnivoice = lambda log: (_Torch(_Cuda(False)), object, object)
            try:
                o = OmniVoiceTTS(Path("."), lambda m: None, wav, wav.with_suffix(".txt"), notice=seen.append)
                with self.assertRaises(tts.OmniVoiceUnavailable):
                    o.load(allow_cpu=False, free_vram=0)
            finally:
                tts.import_omnivoice = real
            self.assertTrue(any("transcripci" in str(m).lower() for m in seen), seen)

    def test_unsupported_cuda_capability_is_a_gpu_reason(self):
        reason = cuda_arch_reason(_Torch(_Cuda(True, (6, 1), ["sm_75", "sm_80"])))
        self.assertIn("sm_61", reason)
        self.assertIn("not supported", reason)

    def test_rtx_4060_runs_the_sm_86_cubin(self):
        reason = cuda_arch_reason(_Torch(_Cuda(True, (8, 9), ["sm_75", "sm_80", "sm_86", "sm_90", "sm_100", "sm_120"])))
        self.assertIsNone(reason)

    def test_gpu_from_another_major_version_is_rejected(self):
        reason = cuda_arch_reason(_Torch(_Cuda(True, (8, 9), ["sm_90"])))
        self.assertIn("sm_89", reason)
        self.assertIn("not supported", reason)

    def test_fallback_notice_names_torch_cuda_vram_and_other_apart(self):
        missing = fallback_message("No module named 'torch'")
        arch = fallback_message("omnivoice skipped GPU: sm_89 not supported by torch (sm_86)")
        vram = fallback_message("omnivoice skipped GPU: vram 1730 MiB < 2000")
        oom = fallback_message("CUDA out of memory")
        other = fallback_message("boom while loading")
        self.assertIn("OmniVoice", missing)
        self.assertIn("NVIDIA", missing)
        self.assertRegex(missing, r"reinstal")
        self.assertIn("Torch", arch)
        self.assertIn("memoria", vram)
        self.assertIn("memoria", oom)
        self.assertIn("log", other)
        self.assertNotRegex(other, r"memoria|GPU")

    def test_mood_prompts_are_built_once_on_first_use(self):
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp)
            (d / "b.wav").write_bytes(b"x")
            (d / "b.txt").write_text("hola", encoding="utf-8")
            o = OmniVoiceTTS(
                Path("."), lambda m: None, d / "a.wav", d / "a.txt",
                mood_refs={"burla": (d / "b.wav", d / "b.txt")},
            )
            o._model = object()
            o._vcp = object
            o.device = "cpu"
            calls = []
            o._cache_prompt = lambda vcp, wav, txt, text: calls.append(wav.name) or f"P-{wav.stem}"
            self.assertEqual(len(o._mood_prompts), 0)
            self.assertEqual(o._prompt_for("burla"), "P-b")
            self.assertEqual(o._prompt_for("burla"), "P-b")
            self.assertEqual(calls, ["b.wav"])


if __name__ == "__main__":
    unittest.main()
