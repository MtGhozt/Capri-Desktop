"""Serialize torch / transformers / omnivoice imports (they are not thread-safe)."""
from __future__ import annotations

import threading
import warnings

from mem_debug import log_rss

_PYDUB_FFMPEG_WARN_FILTERED = False


def _suppress_pydub_ffmpeg_missing_warning() -> None:
    """OmniVoice pulls pydub for in-memory WAV silence trim; ffmpeg is not used on our paths."""
    global _PYDUB_FFMPEG_WARN_FILTERED
    if _PYDUB_FFMPEG_WARN_FILTERED:
        return
    warnings.filterwarnings(
        "ignore",
        category=RuntimeWarning,
        message=r"Couldn't find ffmpeg or avconv - defaulting to ffmpeg, but may not work",
        module="pydub.utils",
    )
    _PYDUB_FFMPEG_WARN_FILTERED = True

IMPORT_LOCK = threading.Lock()
_ready = False
_missing = False
OMNI_MIN_GPU_MIB = 2000  # keep in sync with tts.OMNI_MIN_GPU_MIB


def should_try_omnivoice(tts, *, blocked, has_nvidia, usable_mib, has_ref, min_mib=OMNI_MIN_GPU_MIB) -> bool:
    """Gate OmniVoice before any torch import (auto without clone → Kokoro)."""
    kind = str(tts or "auto").strip().lower()
    if kind not in ("auto", "omnivoice") or blocked:
        return False
    if kind == "auto" and not has_ref:
        return False
    return bool(has_nvidia) and int(usable_mib or 0) >= int(min_mib)


def preload_torch(log=None) -> bool:
    """Import torch and transformers once on the caller thread before worker threads start.

    OmniVoice is imported lazily by import_omnivoice() when the engine is actually
    loaded: importing it at boot used to fail when a pip install was rewriting the
    venv, and it is wasted work when Capri runs in blips/silent mode.

    A light install (setup.ps1 without -OmniVoice) has no torch: that is not fatal,
    STT/wake/Kokoro run on CPU.
    """
    global _ready, _missing
    with IMPORT_LOCK:
        if _ready:
            return True
        if _missing:
            return False
        try:
            import torch  # noqa: F401
        except ImportError as err:
            _missing = True
            if log:
                log(f"torch not installed ({err}); voice runs on CPU (STT, wake, Kokoro)")
            return False

        if log:
            log(f"torch ready version={torch.__version__} cuda={torch.cuda.is_available()}")
        # Before transformers: huggingface_hub snapshots HF_HUB_CACHE at import.
        from omnivoice_cache import prepare_omnivoice_env
        from pathlib import Path
        prepare_omnivoice_env(Path(__file__).resolve().parent / "models", log)
        try:
            import transformers  # noqa: F401

            if log:
                log(f"transformers ready version={getattr(transformers, '__version__', '?')}")
        except Exception as err:
            if log:
                log(f"transformers skip: {err}")
        _ready = True
        log_rss("torch-import", log)
        return True


def import_torch():
    with IMPORT_LOCK:
        import torch

        return torch


def import_whisper_model():
    with IMPORT_LOCK:
        from faster_whisper import WhisperModel

        return WhisperModel


def import_omnivoice(log=None):
    with IMPORT_LOCK:
        # hub_kernels reads USE_HUB_KERNELS at import, which omnivoice pulls in via modeling_utils.
        from omnivoice_cache import prepare_omnivoice_env
        from pathlib import Path
        prepare_omnivoice_env(Path(__file__).resolve().parent / "models", log)
        _suppress_pydub_ffmpeg_missing_warning()
        import torch
        from omnivoice import OmniVoice, VoiceClonePrompt

        if log:
            log("omnivoice imported")
        log_rss("omnivoice-import", log)
        return torch, OmniVoice, VoiceClonePrompt


def cuda_arch_reason(torch) -> str | None:
    """Reject only GPUs no compiled kernel can run (binary compat within a CUDA major)."""
    try:
        if not torch.cuda.is_available():
            return None
        major, minor = torch.cuda.get_device_capability(0)
        arch = f"sm_{major}{minor}"
        archs = [str(name).strip().lower() for name in (torch.cuda.get_arch_list() or [])]
        built = []
        for name in archs:
            digits = name.replace("compute_", "").replace("sm_", "").rstrip("a")
            if len(digits) >= 2 and digits.isdigit():
                built.append((int(digits[:-1]), int(digits[-1])))
        if built and not any(built_major == int(major) and built_minor <= int(minor)
                             for built_major, built_minor in built):
            return f"omnivoice skipped GPU: {arch} not supported by torch ({','.join(archs)})"
    except Exception:
        return None
    return None
