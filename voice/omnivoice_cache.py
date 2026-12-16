"""Log the file behind an OmniVoice null-byte load failure and purge our HF cache once."""
from __future__ import annotations

import os
import re
import shutil
import sys
import time
import traceback
from pathlib import Path

OMNI_MIN_DISK_BYTES = 3 * 1024 * 1024 * 1024
OMNI_MODEL_REPO = "k2-fsa/OmniVoice"
_DISK_BLOCK_PREFIX = "omnivoice disk:"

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


def is_nospace_error(err) -> bool:
    text = str(err or "").lower()
    if "enospc" in text:
        return True
    if "not enough free disk space" in text:
        return True
    if "os error 112" in text or "error 112" in text:
        return True
    if "no space left" in text:
        return True
    return False


def is_disk_block_reason(reason: str) -> bool:
    return str(reason or "").startswith(_DISK_BLOCK_PREFIX)


def drive_letter(path) -> str:
    try:
        resolved = Path(path).resolve()
    except OSError:
        resolved = Path(path)
    drive = resolved.drive
    if drive:
        return drive.upper()
    if sys.platform == "win32":
        return "C:"
    root = resolved.anchor or str(resolved)
    return root[:2].upper() if len(root) >= 2 else "C:"


def disk_block_drive(reason: str) -> str:
    match = re.search(r"omnivoice disk:([A-Za-z]:)", str(reason or ""))
    return match.group(1).upper() if match else "C:"


def nospace_user_message(drive: str, lang=None) -> str:
    from user_notices import notice

    letter = str(drive or "C:").strip().upper()
    if not letter.endswith(":"):
        letter = f"{letter}:"
    return notice("nospace", lang, drive=letter, need=3)


def disk_block_tag(drive: str) -> str:
    return f"{_DISK_BLOCK_PREFIX}{drive_letter(drive)}"


def _omni_model_cached(hub: Path, repo_id: str) -> bool:
    folder = Path(hub) / ("models--" + repo_id.replace("/", "--"))
    try:
        return any((folder / "snapshots").iterdir())
    except OSError:
        return False


def _user_default_hf_hub() -> Path:
    return Path.home() / ".cache" / "huggingface" / "hub"


def _capri_hf_hub(models_dir) -> Path:
    return Path(models_dir) / "hf" / "hub"


def choose_managed_hf_hub_cache(models_dir) -> Path:
    """HF hub dir when the user did not set HF_HOME/HF_HUB_CACHE (no copy/move)."""
    capri = _capri_hf_hub(models_dir)
    if _omni_model_cached(capri, OMNI_MODEL_REPO):
        return capri
    user = _user_default_hf_hub()
    if _omni_model_cached(user, OMNI_MODEL_REPO):
        return user
    return capri


def omni_hub_dir(models_dir) -> Path:
    """Hub path for OmniVoice cache / disk checks (matches prepare_omnivoice_env when managed)."""
    if "HF_HUB_CACHE" in os.environ:
        return Path(os.environ["HF_HUB_CACHE"])
    if "HF_HOME" in os.environ:
        return Path(os.environ["HF_HOME"]) / "hub"
    return choose_managed_hf_hub_cache(models_dir)


def disk_fallback_message(err, lang=None) -> str | None:
    raw = str(err or "")
    if not is_disk_block_reason(raw) and not is_nospace_error(err):
        return None
    drive = disk_block_drive(raw) if is_disk_block_reason(raw) else drive_letter(os.environ.get("HF_HOME") or "C:")
    return nospace_user_message(drive, lang)


def raise_if_disk_failure(err, hf_home) -> None:
    if not is_nospace_error(err):
        return
    from tts import OmniVoiceUnavailable

    raise OmniVoiceUnavailable(disk_block_tag(drive_letter(hf_home))) from err


def ensure_disk_for_omni_download(models_dir, log, hf_home, repo_id: str = OMNI_MODEL_REPO) -> None:
    tag = check_omni_download_disk(models_dir, log, Path(hf_home) / "hub", repo_id)
    if not tag:
        return
    from tts import OmniVoiceUnavailable

    raise OmniVoiceUnavailable(tag)


def check_omni_download_disk(models_dir, log, hub, repo_id: str = OMNI_MODEL_REPO) -> str | None:
    """Return a session disk-block tag when HF_HOME needs space for a first download, else None."""
    hub_path = Path(hub)
    if _omni_model_cached(hub_path, repo_id):
        return None
    try:
        hub_path.mkdir(parents=True, exist_ok=True)
        check_path = hub_path.resolve()
    except OSError as err:
        log(f"omnivoice disk check failed path={hub_path} err={err}")
        return None
    try:
        free = int(shutil.disk_usage(str(check_path)).free)
    except OSError as err:
        log(f"omnivoice disk check failed path={check_path} err={err}")
        return None
    log(f"omnivoice disk check required={OMNI_MIN_DISK_BYTES} free={free} path={check_path}")
    if free >= OMNI_MIN_DISK_BYTES:
        return None
    return disk_block_tag(drive_letter(check_path))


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


def prepare_omnivoice_env(models_dir, log=None) -> bool:
    """Pin the HF hub cache and, on Windows, turn hub kernels off. Returns whether the user set HF_HOME.

    huggingface_hub freezes HF_HOME and HF_HUB_CACHE at import (`preload_torch` imports transformers).
    A later HF_HOME setdefault does not move that snapshot, so kernels repos (`kernels--…`) land in
    ~/.cache/huggingface/hub. USE_HUB_KERNELS is read once at hub_kernels import; only 1/ON/YES/TRUE enable it.
    """
    user_hf = "HF_HOME" in os.environ
    user_hub = "HF_HUB_CACHE" in os.environ
    if not user_hf:
        os.environ["HF_HOME"] = str(Path(models_dir) / "hf")
    if not user_hf and not user_hub:
        hub = choose_managed_hf_hub_cache(models_dir)
        os.environ["HF_HUB_CACHE"] = str(hub)
        if log:
            log(f"omnivoice hf hub={hub}")
    os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
    if sys.platform == "win32":
        os.environ.setdefault("TORCHDYNAMO_DISABLE", "1")
        disable_hub_kernels()
    mod = sys.modules.get("huggingface_hub.constants")
    if mod is not None and not user_hf and not user_hub:
        mod.HF_HUB_CACHE = os.environ["HF_HUB_CACHE"]
        mod.HUGGINGFACE_HUB_CACHE = os.environ["HF_HUB_CACHE"]
    return user_hf


def disable_hub_kernels() -> None:
    """Force transformers hub kernels off, including when hub_kernels was already imported."""
    os.environ["USE_HUB_KERNELS"] = "0"
    mod = sys.modules.get("transformers.integrations.hub_kernels")
    if mod is None:
        return
    mod._TRANSFORMERS_USE_HUB_KERNELS = "0"
    mod._kernels_enabled = False


def is_hub_kernels_triton_error(err, path) -> bool:
    """Triton missing while importing a hub kernels repo. Not cache corruption."""
    if not isinstance(err, ImportError):
        return False
    if "triton" in str(err).lower():
        return True
    return "kernels--" in str(path or "").lower()


def boot_retry(engine, OmniVoice, VoiceClonePrompt, torch, device, dtype, transcript, use_clone, user_hf):
    """_boot once. Null-byte in our HF cache: purge and retry once. Triton/hub kernels: retry once, no purge."""
    err = _boot_once(engine, OmniVoice, VoiceClonePrompt, torch, device, dtype, transcript, use_clone, user_hf)
    if err is None:
        return None
    hf_home = Path(os.environ.get("HF_HOME", engine.models_dir / "hf"))
    raise_if_disk_failure(err, hf_home)
    return err


def _boot_once(engine, OmniVoice, VoiceClonePrompt, torch, device, dtype, transcript, use_clone, user_hf):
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
    if is_hub_kernels_triton_error(err, path):
        if can_retry:
            disable_hub_kernels()
        return can_retry
    if not is_null_bytes_error(err):
        return False
    where = classify_corrupt_path(path, engine.models_dir)
    if where == "venv":
        engine.log(f"omnivoice venv file corrupt path={path}")
        from user_notices import notice
        engine.notice(notice("damaged_install", getattr(engine, "_lang", None)))
        from tts import OmniVoiceUnavailable
        raise OmniVoiceUnavailable(f"omnivoice venv file corrupt path={path}") from err
    if where == "hf" and not user_hf and can_retry:
        return maybe_purge_hf_cache(engine.models_dir, engine.log)
    return False
