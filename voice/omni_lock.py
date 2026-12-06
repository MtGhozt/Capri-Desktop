"""Cross-process OmniVoice load lock and nvidia-smi VRAM probes."""
from __future__ import annotations

import os
import subprocess
import sys
import time
from pathlib import Path

S = None  # bound to server by server.py after import


def try_acquire_omni_lock(
    path: Path | None = None,
    *,
    stale_s: float | None = None,
    wait_s: float | None = None,
    sleep_fn=time.sleep,
    now=None,
) -> bool:
    """Exclusive create of the lock file. Wait for another loader; steal if stale (~2 min)."""
    if path is None:
        path = S.OMNI_LOCK_FILE
    if stale_s is None:
        stale_s = S.OMNI_LOCK_STALE_S
    if wait_s is None:
        wait_s = S.OMNI_LOCK_WAIT_S
    clock = now or time.time
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    deadline = clock() + max(0.0, wait_s)
    while True:
        try:
            fd = os.open(str(path), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            try:
                os.write(fd, f"{os.getpid()}\n{clock()}\n".encode("utf-8"))
            finally:
                os.close(fd)
            return True
        except FileExistsError:
            try:
                age = clock() - path.stat().st_mtime
            except OSError:
                age = stale_s + 1
            if age >= stale_s:
                try:
                    path.unlink()
                    continue
                except OSError:
                    pass
            if clock() >= deadline:
                return False
            sleep_fn(0.4)
        except OSError:
            if clock() >= deadline:
                return False
            sleep_fn(0.4)


def release_omni_lock(path: Path | None = None) -> None:
    try:
        Path(path or S.OMNI_LOCK_FILE).unlink(missing_ok=True)
    except OSError:
        pass


def nvidia_smi_mib(field: str) -> int:
    try:
        out = subprocess.check_output(
            ["nvidia-smi", f"--query-gpu={field}", "--format=csv,noheader,nounits"],
            text=True,
            timeout=5,
            creationflags=subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0,
        )
        return int(out.strip().splitlines()[0].split()[0])
    except Exception:
        return 0


def free_vram_mib() -> int:
    return nvidia_smi_mib("memory.free")


def total_vram_mib() -> int:
    return nvidia_smi_mib("memory.total")
