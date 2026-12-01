'use strict';

// Idle timer for resting heavy things (the local LM Studio model after LMS_IDLE_MIN of no use).
// Pure decision + a tiny timer wrapper with an injectable clock, so the logic is unit-tested.
// Whisper's own idle unload lives in the voice sidecar (voice/stt_idle.py: stt_unload_reason).

const LMS_IDLE_MIN = 30;      // llm.idleUnloadMin in config.json overrides it; 0 turns it off
const CHECK_MS = 60_000;

/** Minutes from config → ms; 0 / negative disables, anything unreadable uses the default. */
function idleMs(minutes, fallbackMin = LMS_IDLE_MIN) {
  const value = minutes == null || minutes === '' ? fallbackMin : Number(minutes);
  const min = Number.isFinite(value) ? value : fallbackMin;
  return min > 0 ? min * 60_000 : 0;
}

/** True once `idleMs` has passed since the last activity (never while busy or disabled). */
function idleDue({ lastActiveAt, now, idleMs: limit, busy = false } = {}) {
  if (!(limit > 0) || busy) return false;
  return now - lastActiveAt >= limit;
}

/**
 * touch() = activity. onIdle fires once per idle spell; the next touch() arms it again.
 * `idleMs` may be a function so config edits apply without restarting the timer.
 */
function createIdleTimer({
  idleMs: limit, busy = () => false, onIdle, now = Date.now,
  setTimer = setInterval, clearTimer = clearInterval, checkMs = CHECK_MS,
} = {}) {
  let lastActiveAt = now();
  let fired = false;
  let timer = null;

  function check() {
    if (fired) return false;
    const ms = typeof limit === 'function' ? limit() : limit;
    if (!idleDue({ lastActiveAt, now: now(), idleMs: ms, busy: busy() })) return false;
    fired = true;
    onIdle();
    return true;
  }

  return {
    touch() {
      lastActiveAt = now();
      fired = false;
    },
    check,
    start() {
      if (timer) return;
      lastActiveAt = now();
      fired = false;
      timer = setTimer(check, checkMs);
      timer?.unref?.();
    },
    stop() {
      if (timer) clearTimer(timer);
      timer = null;
    },
    get fired() { return fired; },
  };
}

module.exports = { LMS_IDLE_MIN, CHECK_MS, idleMs, idleDue, createIdleTimer };
