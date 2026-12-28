'use strict';

// Fired-reminder panel (Listo + optional 10 min snooze). Pending snapshot lives here so main stays thin.

const { deliverReminder, SNOOZE_MS, isSnoozeable } = require('./reminders');

function createReminderFire(deps) {
  const { sendCommand, getReminders, now = () => Date.now() } = deps;
  let pending = null;

  function deliver(item, { line, noMolestar, speak, hold }) {
    pending = isSnoozeable(item) ? { ...item } : null;
    return deliverReminder({
      line,
      noMolestar,
      speak,
      show: () => {
        sendCommand('reminder-fired', {
          text: line,
          hold,
          snooze: Boolean(pending),
        });
      },
    });
  }

  function answer(value) {
    const snap = pending;
    pending = null;
    if (String(value || '') === 'snooze' && snap) {
      const done = getReminders()?.snooze?.(snap, now() + SNOOZE_MS);
      return { ok: true, snoozed: Boolean(done) };
    }
    return { ok: true };
  }

  return { deliver, answer };
}

module.exports = { createReminderFire };