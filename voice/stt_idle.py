"""Whisper idle unload decision and the Ajustes > Oido "Probar microfono" test.

Plain functions that take the engine (duck-typed), so server.py / stt.py stay small and the
decision is unit-testable without audio.
"""
from __future__ import annotations

import time

import numpy as np

SAMPLE_RATE = 16000
MIC_TEST_SECONDS = 3.0


def stt_unload_reason(now, limit_s, mic_off_since, used_at, busy=False, wake_needs_whisper=False) -> str:
    """Why Whisper should be released now ("" = keep it).

    mic-idle: the mic has been off/muted for `limit_s`. stt-idle: the mic is on but nothing has
    been transcribed for `limit_s` (never while capturing / speaking, nor when the wake word
    itself needs Whisper). limit_s <= 0 turns both off.
    """
    if limit_s <= 0:
        return ""
    if mic_off_since and now - mic_off_since >= limit_s:
        return "mic-idle"
    if busy or wake_needs_whisper or not used_at:
        return ""
    return "stt-idle" if now - used_at >= limit_s else ""


def idle_reason(engine, now, limit_s) -> str:
    """stt_unload_reason for a live engine: "" while Whisper is not loaded."""
    if getattr(engine, "_whisper", None) is None:
        return ""
    wake_on = bool(engine.cfg.get("wakeWord")) and not engine.cfg.get("wakeMuted")
    # no openWakeWord (or Whisper-only wake mode): Whisper is what hears "Hey Capri"
    needs = wake_on and (engine.wake_mode() == "whisper" or getattr(engine, "_wake", None) in (None, False))
    busy = bool(getattr(engine, "capturing", False) or getattr(engine, "_speaking", False))
    return stt_unload_reason(
        now, limit_s, getattr(engine, "_mic_off_since", 0.0),
        getattr(engine, "_stt_used_at", 0.0), busy, needs,
    )


def run_mic_test(engine, seconds: float = MIC_TEST_SECONDS) -> dict:
    """Record ~3 s from the open mic and report what Whisper heard (blocking: run in a thread)."""
    out = {"type": "mic_test", "ok": False, "text": "", "level": 0.0, "error": ""}
    if getattr(engine, "capturing", False):
        return {**out, "error": "busy"}
    if getattr(engine, "stream", None) is None:
        return {**out, "error": "mic-off"}
    chunks: list = []
    engine._test_buf = chunks  # the audio loop copies every chunk here while it is set
    try:
        time.sleep(seconds)
    finally:
        engine._test_buf = None
    audio = np.concatenate(list(chunks)) if chunks else np.zeros(0, dtype=np.float32)
    if audio.size < SAMPLE_RATE * 0.5:
        return {**out, "error": "no-audio"}
    level = float(np.sqrt(np.mean(np.square(audio), dtype=np.float32)))
    try:
        text = engine.transcribe(audio)
    except Exception as err:
        return {**out, "level": level, "error": str(err) or "stt-failed"}
    return {**out, "ok": True, "text": (text or "").strip(), "level": level}
