"""Mic input: native PortAudio rate, resample for STT, bounded open retries."""
from __future__ import annotations

import re

import numpy as np

MIC_OPEN_FAIL_MSG = "No pude abrir el micrófono, probá elegir otro en Ajustes"


def pa_error_code(err) -> int | None:
    match = re.search(r"PaErrorCode\s+(-?\d+)", str(err))
    if not match:
        return None
    try:
        return int(match.group(1))
    except ValueError:
        return None


def input_device_native_samplerate(sd, stt_rate: int, device) -> int:
    """PortAudio default rate for this input (WASAPI often rejects 16 kHz)."""
    try:
        if device is None:
            device = sd.default.device[0]
        info = sd.query_devices(device)
        sr = float(info.get("default_samplerate") or 0)
        if sr > 0:
            return int(round(sr))
    except Exception:
        pass
    return int(stt_rate)


def resample_float32(pcm: np.ndarray, sr: int, target: int) -> np.ndarray:
    want = int(target)
    if sr == want or pcm.size == 0:
        return np.asarray(pcm, dtype=np.float32)
    n = int(round(len(pcm) * want / sr))
    if n <= 0:
        return np.zeros(0, dtype=np.float32)
    x_old = np.linspace(0.0, 1.0, num=len(pcm), endpoint=False)
    x_new = np.linspace(0.0, 1.0, num=n, endpoint=False)
    return np.interp(x_new, x_old, pcm.astype(np.float32)).astype(np.float32)


def mic_input_log_detail(sd, device, samplerate: int) -> str:
    try:
        if device is None:
            device = sd.default.device[0]
        info = sd.query_devices(device)
        hostapi = int(info.get("hostapi") or 0)
        host = str(sd.query_hostapis(hostapi).get("name") or "?")
        name = str(info.get("name") or "?")
        return f"device={name!r} hostapi={host!r} rate={samplerate}"
    except Exception as ex:
        return f"device=? rate={samplerate} ({ex})"


def open_mic_with_retry(log, sd, stt_rate: int, device, extra, wasapi_extra_settings, open_stream):
    """One retry for -9996 / -9997 / -9984. Returns (stream, device, capture_rate)."""
    err = None
    for attempt in (0, 1):
        samplerate = input_device_native_samplerate(sd, stt_rate, device)
        try:
            stream = open_stream(device, extra, samplerate)
            return stream, device, samplerate
        except Exception as exc:
            err = exc
            if attempt == 1:
                break
            code = pa_error_code(exc)
            if code == -9996:
                log(f"mic invalid device ({exc}); retrying default input")
                device = None
                extra = wasapi_extra_settings(device)
            elif code == -9997:
                log(
                    f"mic invalid sample rate ({exc}); retrying native "
                    f"{input_device_native_samplerate(sd, stt_rate, device)} Hz"
                )
            elif code == -9984 and extra is not None:
                log(f"mic failed with WASAPI shared mode ({exc}); retrying without extra settings")
                extra = None
            else:
                break
    raise err