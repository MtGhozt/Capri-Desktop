'use strict';

// Idle sleep: the local model is released after LMS_IDLE_MIN without use, only when Capri
// loaded it, and woken lazily. (Real LM Studio / lms.exe is not run here.)

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { LMS_IDLE_MIN, idleMs, idleDue, createIdleTimer } = require('../src/main/idle-sleep');
const { createLms } = require('../src/main/lms');

test('30 minutes by default; config minutes convert, 0 disables, junk uses the default', () => {
  assert.equal(LMS_IDLE_MIN, 30);
  assert.equal(idleMs(undefined), 30 * 60_000);
  assert.equal(idleMs(''), 30 * 60_000);
  assert.equal(idleMs(5), 5 * 60_000);
  assert.equal(idleMs('2.5'), 150_000);
  assert.equal(idleMs(0), 0);
  assert.equal(idleMs(-3), 0);
  assert.equal(idleMs('abc'), 30 * 60_000);
});

test('idleDue: only after the limit, never when disabled or busy', () => {
  const base = { lastActiveAt: 1000, idleMs: 600 };
  assert.equal(idleDue({ ...base, now: 1599 }), false);
  assert.equal(idleDue({ ...base, now: 1600 }), true);
  assert.equal(idleDue({ ...base, now: 99999, busy: true }), false);
  assert.equal(idleDue({ ...base, now: 99999, idleMs: 0 }), false);
});

function clockTimer(limit, extra = {}) {
  let clock = 0;
  const calls = [];
  const timer = createIdleTimer({
    idleMs: limit, onIdle: () => calls.push(clock), now: () => clock, ...extra,
  });
  return { timer, calls, set: (t) => { clock = t; } };
}

test('createIdleTimer fires once per idle spell and touch() arms it again', () => {
  const h = clockTimer(1000);
  h.set(999); h.timer.check();
  assert.deepEqual(h.calls, []);
  h.set(1000); h.timer.check();
  h.set(5000); h.timer.check(); // already fired: no repeat
  assert.deepEqual(h.calls, [1000]);
  h.set(6000); h.timer.touch();
  h.set(6999); h.timer.check();
  assert.deepEqual(h.calls, [1000]);
  h.set(7000); h.timer.check();
  assert.deepEqual(h.calls, [1000, 7000]);
});

test('busy blocks the sleep and the limit can be a live function', () => {
  let busy = true;
  let limit = 1000;
  const h = clockTimer(() => limit, { busy: () => busy });
  h.set(5000); h.timer.check();
  assert.deepEqual(h.calls, []);
  busy = false;
  limit = 0; h.timer.check();
  assert.deepEqual(h.calls, []);
  limit = 1000; h.timer.check();
  assert.deepEqual(h.calls, [5000]);
});

test('start/stop manage one interval and start counts as activity', () => {
  const log = [];
  let clock = 50;
  const timer = createIdleTimer({
    idleMs: 100, onIdle() {}, now: () => clock, checkMs: 7,
    setTimer: (fn, ms) => { log.push(['set', ms]); return { unref() {} }; },
    clearTimer: () => log.push(['clear']),
  });
  timer.start(); timer.start();
  timer.stop(); timer.stop();
  assert.deepEqual(log, [['set', 7], ['clear']]);
});

// `up` = LM Studio's server already answers at start (the user's); otherwise Capri boots it.
function lmsWith(runs, cfg = {}, { up = false } = {}) {
  const calls = [];
  let probes = 0;
  const lms = createLms({
    loadConfig: () => ({ llm: { baseUrl: 'http://x/v1', ...cfg } }),
    onStatus() {},
    exists: () => true,
    run: async (args) => { calls.push(args.join(' ')); return runs(args); },
    probe: async () => up || ++probes > 1,
  });
  return { lms, calls };
}

test('lms: a model Capri did not start is never put to sleep', async () => {
  const { lms, calls } = lmsWith(() => ({ ok: true }), {}, { up: true });
  assert.equal(await lms.start(), 'ready');
  assert.equal(lms.startedByCapri, false);
  assert.equal(await lms.sleep(), false);
  assert.deepEqual(calls, []);
});

test('lms: sleeping unloads once, and the next use wakes it lazily', async () => {
  const { lms, calls } = lmsWith(() => ({ ok: true }));
  assert.equal(await lms.start(), 'ready');
  assert.equal(lms.startedByCapri, true);
  calls.length = 0;
  assert.equal(await lms.sleep(), true);
  assert.equal(lms.status(), 'asleep');
  assert.deepEqual(calls, ['unload --all']);
  assert.equal(await lms.sleep(), false, 'already asleep');
  assert.equal(await lms.whenReady(), 'ready');
  assert.ok(calls.some((c) => c.startsWith('load ')), calls.join(' | '));
  assert.equal(lms.status(), 'ready');
});

test('lms: a failed unload keeps it ready, and idleUnloadMin 0 turns sleep off', async () => {
  const bad = lmsWith((args) => ({ ok: args[0] !== 'unload' }));
  await bad.lms.start();
  assert.equal(await bad.lms.sleep(), false);
  assert.equal(bad.lms.status(), 'ready');
  const off = lmsWith(() => ({ ok: true }), { idleUnloadMin: 0 });
  assert.equal(off.lms.idleEnabled(), false);
  assert.equal(lmsWith(() => ({ ok: true })).lms.idleEnabled(), true);
});