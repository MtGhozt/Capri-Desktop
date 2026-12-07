"""Log the file behind an OmniVoice null-byte load failure and purge our HF cache once."""
from __future__ import annotations

import shutil
import time
import traceback
from pathlib import Path

NULL_PURGE_MARKER = ".omnivoice-null-purge"
NULL_PURGE_WINDOW_S = 24 * 60 * 60
# Only these two trees. A zero-filled .py lands in one of them after a crash mid-write.
_PURGE_REL = (
    ("hub", "models--k2-fsa--OmniVoice"),
    ("modules",),
)
_SOURCE_KEYS = ("source_path", "filename", "path")


def is_null_bytes_error(err) -> bool:
    return "null bytes" in str(err).lower()


def failing_file_from_err(err) -> str:
    """Prefer err.filename. A null-byte SyntaxError from importlib leaves it empty and the
    last frame is frozen importlib, so the compiled path is taken from loader frame locals."""
    name = getattr(err, "filename", None)
    if name:
        return str(name)
    tb = getattr(err, "__traceback__", None)
    found = ""
    while tb is not None:
        locs = tb.tb_frame.f_locals
        for key in _SOURCE_KEYS:
            val = locs.get(key)
            if _is_source(val):
                found = str(val)
        owner_path = getattr(locs.get("self"), "path", None)
        if _is_source(owner_path):
            found = str(owner_path)
        tb = tb.tb_next
    if found:
        return found
    saved = getattr(err, "__traceback__", None)
    frames = traceback.extract_tb(saved) if saved is not None else ()
    if frames:
        return str(frames[-1].filename or "")
    return ""


def _is_source(val) -> bool:
    return isinstance(val, (str, Path)) and str(val).lower().endswith((".py", ".pyw"))


def classify_corrupt_path(path, models_dir) -> str:
    """'hf' under models/hf, 'venv' under the sibling voice/.venv, else 'other'."""
    if not path:
        return "other"
    try:
        target = Path(path).resolve()
        models = Path(models_dir).resolve()
    except OSError:
        return "other"
    if _under(target, models / "hf"):
        return "hf"
    if _under(target, models.parent / ".venv"):
        return "venv"
    return "other"


def _under(child: Path, parent: Path) -> bool:
    try:
        child.relative_to(parent.resolve())
        return True
    except (OSError, ValueError):
        return False


def null_purge_marker(models_dir) -> Path:
    return Path(models_dir) / "hf" / NULL_PURGE_MARKER


def _purge_hf_targets(models_dir, log, *, reason: str, touch_marker: float | None) -> bool:
    models = Path(models_dir)
    hf = models / "hf"
    voice = models.resolve().parent
    if touch_marker is not None:
        try:
            hf.mkdir(parents=True, exist_ok=True)
            null_purge_marker(models).write_text(f"{touch_marker}\n", encoding="utf-8")
        except OSError:
            return False
    if not hf.exists() and not hf.is_symlink():
        return False
    try:
        root = hf.resolve()
        root.relative_to(voice.resolve())
    except (OSError, ValueError):
        return False
    deleted = False
    for parts in _PURGE_REL:
        target = hf.joinpath(*parts)
        if not target.exists() and not target.is_symlink():
            continue
        try:
            resolved = target.resolve()
            resolved.relative_to(root)
        except (OSError, ValueError):
            continue
        if resolved == root:
            continue
        shutil.rmtree(resolved)
        deleted = True
    if deleted:
        log(f"omnivoice cache purged reason={reason} path={hf}")
    return deleted


def maybe_purge_hf_cache(models_dir, log, now=None) -> bool:
    """Delete the OmniVoice hub snapshot and HF modules. False when the 24h marker is fresh."""
    models = Path(models_dir)
    now_s = time.time() if now is None else float(now)
    if _marker_fresh(null_purge_marker(models), now_s):
        return False
    return _purge_hf_targets(models, log, reason="null-bytes", touch_marker=now_s)


def purge_hf_omnivoice_trees(models_dir, log) -> bool:
    """Delete OmniVoice hub + modules for reinstall repair (ignores the 24h marker)."""
    return _purge_hf_targets(models_dir, log, reason="reinstall-repair", touch_marker=None)


def _marker_fresh(marker: Path, now_s: float) -> bool:
    try:
        ts = float(marker.read_text(encoding="utf-8").strip())
    except (OSError, ValueError):
        return False
    return (now_s - ts) < NULL_PURGE_WINDOW_S


def boot_retry(engine, OmniVoice, VoiceClonePrompt, torch, device, dtype, transcript, use_clone, user_hf):
    """_boot once. On a null-byte file in our HF cache, purge and retry a single time."""
    try:
        engine._boot(OmniVoice, VoiceClonePrompt, torch, device, dtype, transcript, use_clone)
        return None
    except Exception as err:
        return _after_boot(
            engine, err, OmniVoice, VoiceClonePrompt, torch,
            device, dtype, transcript, use_clone, user_hf, can_retry=True,
        )


def _after_boot(engine, err, OmniVoice, VoiceClonePrompt, torch, device, dtype, transcript, use_clone, user_hf, *, can_retry):
    engine.close()
    if _wants_retry(engine, err, user_hf=user_hf, can_retry=can_retry):
        try:
            engine._boot(OmniVoice, VoiceClonePrompt, torch, device, dtype, transcript, use_clone)
            return None
        except Exception as err2:
            return _after_boot(
                engine, err2, OmniVoice, VoiceClonePrompt, torch,
                device, dtype, transcript, use_clone, user_hf, can_retry=False,
            )
    return err


def _wants_retry(engine, err, *, user_hf: bool, can_retry: bool) -> bool:
    path = failing_file_from_err(err)
    engine.log(f"omnivoice load failed file={path} err={err}")
    if not is_null_bytes_error(err):
        return False
    where = classify_corrupt_path(path, engine.models_dir)
    if where == "venv":
        engine.log(f"omnivoice venv file corrupt path={path}")
        engine.notice("Tu instalación de voz está dañada. Usá Reinstalar voz.")
        from tts import OmniVoiceUnavailable
        raise OmniVoiceUnavailable(f"omnivoice venv file corrupt path={path}") from err
    if where == "hf" and not user_hf and can_retry:
        return maybe_purge_hf_cache(engine.models_dir, engine.log)
    return False
