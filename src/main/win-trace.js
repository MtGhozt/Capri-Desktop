'use strict';

// Cheap, always-on window diagnostics: one line per real change, rate-limited against spam.
// Focus steal = Capri became the foreground HWND without a recent user/menu/chat allow.

const RATE_MS = 400;

function createWinTrace({ log, now = () => Date.now() } = {}) {
  let lastLine = '';
  let lastAt = 0;
  let allowUntil = 0;
  let allowWhy = '';

  function emit(line) {
    if (!log) return;
    const t = now();
    if (line === lastLine && t - lastAt < RATE_MS) return;
    lastLine = line;
    lastAt = t;
    log(line);
  }

  function call(op, reason, extra = '') {
    emit(`[capri] win ${op} reason=${reason || 'unknown'}${extra ? ` ${extra}` : ''}`);
  }

  function expectFocus(reason, ms = 4000) {
    allowUntil = now() + ms;
    allowWhy = String(reason || '');
  }

  function noteForeground({ fg, selfHwnd } = {}) {
    if (fg == null || selfHwnd == null) return;
    if (String(fg) !== String(selfHwnd)) return;
    if (now() <= allowUntil) return;
    emit(`[capri] focus-steal fg=capri without user action (last-allow=${allowWhy || 'none'})`);
  }

  return { call, expectFocus, noteForeground };
}

module.exports = { createWinTrace };
