"""Optional RSS breadcrumbs for voice sidecar memory (CAPRI_VOICE_MEM=1)."""
from __future__ import annotations

import os
import sys

# Off by default: never spam voice.log unless someone is chasing RAM.
_ON = os.environ.get("CAPRI_VOICE_MEM") == "1"


def rss_mb() -> int:
    """Current process working set in MiB (best-effort; 0 if the probe fails)."""
    try:
        if sys.platform == "win32":
            import ctypes
            from ctypes import wintypes

            class PROCESS_MEMORY_COUNTERS(ctypes.Structure):
                _fields_ = [
                    ("cb", wintypes.DWORD),
                    ("PageFaultCount", wintypes.DWORD),
                    ("PeakWorkingSetSize", ctypes.c_size_t),
                    ("WorkingSetSize", ctypes.c_size_t),
                    ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
                    ("QuotaPagedPoolUsage", ctypes.c_size_t),
                    ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
                    ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                    ("PagefileUsage", ctypes.c_size_t),
                    ("PeakPagefileUsage", ctypes.c_size_t),
                ]

            counters = PROCESS_MEMORY_COUNTERS()
            counters.cb = ctypes.sizeof(counters)
            get_mem = ctypes.windll.psapi.GetProcessMemoryInfo
            get_mem.argtypes = [
                wintypes.HANDLE,
                ctypes.POINTER(PROCESS_MEMORY_COUNTERS),
                wintypes.DWORD,
            ]
            get_mem.restype = wintypes.BOOL
            if not get_mem(
                ctypes.windll.kernel32.GetCurrentProcess(),
                ctypes.byref(counters),
                counters.cb,
            ):
                return 0
            return int(counters.WorkingSetSize // (1024 * 1024))
        with open("/proc/self/status", encoding="utf-8") as fh:
            for line in fh:
                if line.startswith("VmRSS:"):
                    return int(line.split()[1]) // 1024
    except Exception:
        return 0
    return 0


def log_rss(step: str, log) -> None:
    """Log `mem rss_mb=N step=…` when CAPRI_VOICE_MEM=1; no-op otherwise."""
    if not _ON or log is None:
        return
    log(f"mem rss_mb={rss_mb()} step={step}")
