'use strict';

// Gentle break suggestion after 2 h of continuous activity. Idle ≥ 5 min resets the clock.
// Injectable idle/clock/config so unit tests never touch Electron.

const { uiLabels } = require('./ui-labels');

const IDLE_RESET_S = 300;
const ACTIVE_MS = 120 * 60 * 1000;
const SNOOZE_MS = 30 * 60 * 1000;
const TICK_MS = 30_000;

function createHealthBreaks(deps = {}) {
  const {
    sendCommand = () => {},
    getIdleTime = () => 0,
    enabled = () => true,
    visible = () => true,
    gameActive = () => false,
    lang = () => 'es',
    now = () => Date.now(),
    setIntervalFn = setInterval,
    clearIntervalFn = clearInterval,
  } = deps;

  let activeMs = 0;
  let lastAt = null;
  let pending = false;
  let snoozeUntil = 0;
  let timer = null;

  function copy() {
    const L = uiLabels(lang() === 'en' ? 'en' : 'es').offers;
    return { text: L.healthAsk, done: L.healthDone, later: L.healthLater };
  }

  function suppressed() {
    return !enabled() || !visible() || Boolean(gameActive());
  }

  function tick() {
    const t = now();
    let idle = 0;
    try { idle = Number(getIdleTime()) || 0; } catch { idle = 0; }
    if (idle >= IDLE_RESET_S) {
      activeMs = 0;
      lastAt = t;
      return { fired: false, reset: true };
    }
    if (lastAt != null) activeMs += Math.max(0, t - lastAt);
    lastAt = t;
    if (pending || suppressed()) return { fired: false };
    if (snoozeUntil && t < snoozeUntil) return { fired: false };
    if (activeMs < ACTIVE_MS) return { fired: false };
    pending = true;
    snoozeUntil = 0;
    sendCommand('health-break', copy());
    return { fired: true };
  }

  function answer(value) {
    pending = false;
    if (String(value || '') === 'later') {
      snoozeUntil = now() + SNOOZE_MS;
      return { ok: true, snoozed: true };
    }
    activeMs = 0;
    snoozeUntil = 0;
    lastAt = now();
    return { ok: true, done: true };
  }

  function start() {
    if (timer) return;
    lastAt = now();
    timer = setIntervalFn(tick, TICK_MS);
  }

  function stop() {
    if (timer) clearIntervalFn(timer);
    timer = null;
  }

  return { tick, answer, start, stop, copy };
}

module.exports = {
  createHealthBreaks, IDLE_RESET_S, ACTIVE_MS, SNOOZE_MS, TICK_MS,
};
