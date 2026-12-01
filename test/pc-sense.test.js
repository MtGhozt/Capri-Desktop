'use strict';

// Sentir la PC: what counts as news, the per-category cooldowns and when she stays quiet.
// The real PowerShell / os read is not run here (not verified on real hardware).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/main/pc-sense');

const snap = (devices = [], battery = null, cpu = null) => ({ devices, battery, cpu });
const bat = (pct, charging) => ({ pct, charging });

test('parseSnapshot reads devices and battery, tolerating one device or none', () => {
  assert.deepEqual(
    S.parseSnapshot('{"devices":["Headphones (Realtek)","Xbox Controller"],"battery":{"EstimatedChargeRemaining":80,"BatteryStatus":2}}'),
    { devices: ['Headphones (Realtek)', 'Xbox Controller'], battery: { pct: 80, charging: true } },
  );
  assert.deepEqual(S.parseSnapshot('{"devices":"Solo uno","battery":null}'), { devices: ['Solo uno'], battery: null });
  assert.deepEqual(S.parseSnapshot('{"devices":null,"battery":{"EstimatedChargeRemaining":12,"BatteryStatus":1}}'),
    { devices: [], battery: { pct: 12, charging: false } });
  assert.equal(S.parseSnapshot('basura'), null);
  assert.equal(S.parseSnapshot(''), null);
});

test('cpuPercent is the busy share of all cores between two readings', () => {
  const core = (idle, busy) => ({ times: { user: busy, nice: 0, sys: 0, idle, irq: 0 } });
  assert.equal(S.cpuPercent([core(0, 0), core(0, 0)], [core(10, 90), core(30, 70)]), 80);
  assert.equal(S.cpuPercent(null, [core(1, 1)]), null);
  assert.equal(S.cpuPercent([core(5, 5)], [core(5, 5)]), null);
});

test('diffSnapshots: devices in and out, charger flips, nothing without a baseline', () => {
  assert.deepEqual(S.diffSnapshots(null, snap(['A'])), []);
  const a = snap(['Speakers'], bat(50, false));
  assert.deepEqual(S.diffSnapshots(a, snap(['Speakers', 'Headset'], bat(50, false))),
    [{ category: 'device', kind: 'added', name: 'Headset' }]);
  assert.deepEqual(S.diffSnapshots(a, snap([], bat(50, false))),
    [{ category: 'device', kind: 'removed', name: 'Speakers' }]);
  assert.deepEqual(S.diffSnapshots(a, snap(['Speakers'], bat(50, true))), [{ category: 'charger', kind: 'plugged' }]);
  assert.deepEqual(S.diffSnapshots(snap([], bat(50, true)), snap([], bat(50, false))), [{ category: 'charger', kind: 'unplugged' }]);
  assert.deepEqual(S.diffSnapshots(a, snap(['Speakers'], bat(49, false))), []);
  assert.deepEqual(S.diffSnapshots(snap(['x'], null), snap(['x'], bat(50, true))), []); // desktop PC
});

test('senseStep: CPU must stay above 90% for 2 polls, and low battery only on battery', () => {
  let state = { prev: null, highPolls: 0 };
  let step = S.senseStep(state, snap([], null, 95));
  assert.deepEqual(step.events, []);
  step = S.senseStep(step.state, snap([], null, 97));
  assert.deepEqual(step.events, [{ category: 'cpu', kind: 'high', pct: 97 }]);
  step = S.senseStep(step.state, snap([], null, 50)); // a dip resets the count
  step = S.senseStep(step.state, snap([], null, 99));
  assert.deepEqual(step.events, []);
  assert.deepEqual(S.senseStep(state, snap([], null, 90)).events, []); // 90 is not above 90
  assert.deepEqual(S.senseStep(state, snap([], bat(14, false))).events, [{ category: 'battery', kind: 'low', pct: 14 }]);
  assert.deepEqual(S.senseStep(state, snap([], bat(15, false))).events, []);
  assert.deepEqual(S.senseStep(state, snap([], bat(5, true))).events, []);
});

test('cooldowns are per category: 10 min for devices, 30 for CPU and battery', () => {
  assert.equal(S.COOLDOWN_MS.device, 10 * 60_000);
  assert.equal(S.COOLDOWN_MS.cpu, 30 * 60_000);
  assert.equal(S.COOLDOWN_MS.battery, 30 * 60_000);
  const dev = { category: 'device', kind: 'added', name: 'x' };
  const cpu = { category: 'cpu', kind: 'high', pct: 95 };
  let r = S.pickReaction([dev], {}, 10_000_000);
  assert.equal(r.event, dev);
  const again = S.pickReaction([dev], r.lastAt, 10_000_000 + 9 * 60_000);
  assert.equal(again.event, null);
  assert.equal(S.pickReaction([dev], r.lastAt, 10_000_000 + 10 * 60_000).event, dev);
  // another category is not held back by the device cooldown
  assert.equal(S.pickReaction([cpu], r.lastAt, 10_000_000 + 1000).event, cpu);
  r = S.pickReaction([cpu], {}, 50_000_000);
  assert.equal(S.pickReaction([cpu], r.lastAt, 50_000_000 + 29 * 60_000).event, null);
  assert.equal(S.pickReaction([cpu], r.lastAt, 50_000_000 + 30 * 60_000).event, cpu);
  // two events in one poll: the one in cooldown is skipped, the next one speaks
  assert.equal(S.pickReaction([dev, cpu], { device: 50_000_000 }, 5_000_001).event, cpu);
});

test('canSense: off for the skill, games / No molestar and DORMANT', () => {
  assert.equal(S.canSense({}), true);
  assert.equal(S.canSense({ skill: false }), false);
  assert.equal(S.canSense({ enabled: false }), false);
  assert.equal(S.canSense({ gameActive: true }), false);
  assert.equal(S.canSense({ asleep: true }), false);
});

test('lines are short Spanish and name the kind of device', () => {
  const first = () => 0;
  assert.match(S.lineFor({ category: 'device', kind: 'added', name: 'Headphones (Realtek Audio)' }, first), /auriculares/);
  assert.match(S.lineFor({ category: 'device', kind: 'removed', name: 'Xbox Wireless Controller' }, first), /control/);
  assert.match(S.lineFor({ category: 'device', kind: 'added', name: 'Galaxy S23' }, first), /celu/);
  assert.match(S.lineFor({ category: 'device', kind: 'added', name: 'Cosa rara' }, first), /dispositivo/);
  assert.match(S.lineFor({ category: 'cpu', kind: 'high', pct: 97 }, first), /97/);
  assert.match(S.lineFor({ category: 'battery', kind: 'low', pct: 12 }, first), /12/);
  assert.match(S.lineFor({ category: 'charger', kind: 'plugged' }, first), /argador/);
  assert.equal(S.lineFor({ category: 'nope', kind: 'x' }), '');
});

function harness({ gate = () => ({}), busy = () => false } = {}) {
  const reads = [];
  const said = [];
  let clock = 100_000_000;
  const queue = [];
  let idle = 0;
  let busyTime = 0;
  const cpuLoad = { pct: 0 }; // each os.cpus() reading adds 100 ticks at this busy share
  const sense = S.createPcSense({
    readDevices: async () => { reads.push(1); return queue.shift() ?? null; },
    readCpus: () => {
      busyTime += cpuLoad.pct;
      idle += 100 - cpuLoad.pct;
      return [{ times: { user: busyTime, idle } }];
    },
    gate: () => gate(),
    busy: () => busy(),
    onReact: (line, event) => said.push({ line, event }),
    now: () => clock,
    rand: () => 0,
  });
  const advance = (ms) => { clock += ms; };
  // one device poll per call (60 s apart); `sense.tick()` alone is a 20 s CPU-only tick
  const devTick = () => { advance(S.DEVICE_POLL_MS); return sense.tick(); };
  return { sense, reads, said, queue, advance, devTick, cpuLoad };
}

test('first poll is only a baseline; the next change speaks once and then waits out the cooldown', async () => {
  const h = harness();
  h.queue.push(snap(['Speakers']), snap(['Speakers', 'Headset']), snap(['Speakers']), snap(['Speakers', 'Headset']));
  await h.devTick();
  assert.equal(h.said.length, 0);
  await h.devTick();
  assert.equal(h.said.length, 1);
  assert.equal(h.said[0].event.kind, 'added');
  await h.devTick(); // removal 60 s later: still inside the 10 min device cooldown
  await h.devTick();
  assert.equal(h.said.length, 1);
  h.queue.push(snap(['Speakers']));
  h.advance(11 * 60_000);
  await h.sense.tick();
  assert.equal(h.said.length, 2);
  assert.equal(h.said[1].event.kind, 'removed');
});

test('20 s ticks only read the CPU; PowerShell (devices + battery) runs once per 60 s', async () => {
  const h = harness();
  h.queue.push(snap(['A']), snap(['A', 'B']));
  await h.sense.tick();
  assert.equal(h.reads.length, 1, 'first tick: baseline read');
  h.advance(S.POLL_MS); await h.sense.tick();
  h.advance(S.POLL_MS); await h.sense.tick();
  assert.equal(h.reads.length, 1, 'two 20 s ticks: no PowerShell');
  assert.equal(h.said.length, 0);
  h.advance(S.POLL_MS); await h.sense.tick();
  assert.equal(h.reads.length, 2, 'the 60 s mark polls devices');
  assert.equal(h.said.length, 1);
});

test('sustained CPU is caught from the 20 s ticks without any device poll', async () => {
  const h = harness();
  h.queue.push(snap(['A']));
  await h.sense.tick(); // baseline (cpu has no previous reading yet)
  h.cpuLoad.pct = 95;
  h.advance(S.POLL_MS); await h.sense.tick();
  assert.equal(h.said.length, 0);
  h.advance(S.POLL_MS); await h.sense.tick();
  assert.equal(h.reads.length, 1);
  assert.equal(h.said.length, 1);
  assert.equal(h.said[0].event.category, 'cpu');
});

test('Spanish / HID controllers are named "un control"', () => {
  for (const name of ['Dispositivo de juego compatible con HID', 'Mando inalámbrico Xbox', 'Xbox 360 Controller for Windows', 'Wireless Controller DualSense', 'DualShock 4']) {
    assert.match(S.lineFor({ category: 'device', kind: 'added', name }, () => 0), /un control/, name);
  }
});

test('while paused (game, No molestar, DORMANT, skill off) it does not even read, and forgets the baseline', async () => {
  let paused = false;
  const h = harness({ gate: () => ({ gameActive: paused }) });
  h.queue.push(snap(['A']));
  await h.devTick();
  paused = true;
  const before = h.reads.length;
  await h.devTick();
  assert.equal(h.reads.length, before, 'no poll while paused');
  paused = false;
  h.queue.push(snap(['A', 'B']), snap(['A', 'B', 'C']));
  await h.devTick(); // new baseline: B appeared while paused, that is not news
  assert.equal(h.said.length, 0);
  await h.devTick();
  assert.equal(h.said.length, 1);
  assert.equal(h.said[0].event.name, 'C');
});

test('busy talking: the change is dropped silently and does not burn the cooldown', async () => {
  let talking = true;
  const h = harness({ busy: () => talking });
  h.queue.push(snap(['A']), snap(['A', 'B']));
  await h.devTick();
  await h.devTick();
  assert.equal(h.said.length, 0);
  talking = false;
  h.queue.push(snap(['A', 'B', 'C']));
  await h.devTick();
  assert.equal(h.said.length, 1);
});

test('a failed read changes nothing, and start/stop only manage the timer', async () => {
  const h = harness();
  h.queue.push(null);
  await h.devTick();
  assert.equal(h.said.length, 0);
  const timers = [];
  const sense = S.createPcSense({
    readDevices: async () => null, gate: () => ({}), onReact() {},
    setTimer: (fn, ms) => { timers.push(ms); return { unref() {} }; },
    clearTimer: (t) => timers.push('cleared'),
  });
  sense.start(); sense.start();
  assert.deepEqual(timers, [S.POLL_MS]);
  sense.stop();
  assert.deepEqual(timers, [S.POLL_MS, 'cleared']);
});

test('wirePcSense: reads the pcSense skill, game and DORMANT state, and speaks plus shows the line', async () => {
  const cfg = { skills: { pcSense: true } };
  const state = { overlayFolded: false };
  let game = false;
  const spoken = [];
  const sent = [];
  const logs = [];
  let clock = 1_000_000;
  const queue = [snap(['A']), snap(['A', 'Headset'])];
  const sense = S.wirePcSense({
    config: { load: () => cfg }, state, isGameActive: () => game,
    sendCommand: (name, payload) => sent.push([name, payload]),
    speakLine: (line) => spoken.push(line),
    log: (m) => logs.push(m),
    readDevices: async () => queue.shift() ?? null,
    readCpus: () => [],
    now: () => (clock += S.DEVICE_POLL_MS),
    rand: () => 0,
  });
  cfg.skills.pcSense = false;
  await sense.tick();
  assert.equal(queue.length, 2, 'skill off: no poll');
  cfg.skills.pcSense = true;
  game = true;
  await sense.tick();
  assert.equal(queue.length, 2, 'game / No molestar: no poll');
  game = false;
  state.overlayFolded = true;
  await sense.tick();
  assert.equal(queue.length, 2, 'DORMANT: no poll');
  state.overlayFolded = false;
  await sense.tick();
  await sense.tick();
  assert.equal(spoken.length, 1);
  assert.deepEqual(sent, [['line', { badge: 'PC', text: spoken[0] }]]);
  assert.deepEqual(logs, ['pc-sense device.added']);
});
