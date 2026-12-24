'use strict';

// Her menu can never hold the screen: main follows her heartbeat, takes the clicks back when she
// goes quiet, and closes the menu on demand (tray, Ctrl+Alt+M, Esc), reloading her if she can't.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createMenuGuard, SILENT_MS, FORCE_WAIT_MS, STUCK_MS } = require('../src/main/menu-guard');

function setup() {
  let t = 1000;
  let through = true;
  const calls = [];
  const guard = createMenuGuard({
    now: () => t,
    clickThrough: () => through,
    setClickThrough: (on) => { through = on; calls.push(['through', on]); },
    sendCommand: (name, payload) => calls.push(['cmd', name, payload]),
    keyboardOff: () => calls.push(['keyboardOff']),
    reload: () => calls.push(['reload']),
    onMenu: (open) => calls.push(['esc', open]),
    log: () => {},
  });
  return { guard, calls, advance: (ms) => { t += ms; }, through: () => through, setThrough: (v) => { through = v; } };
}

test('the window follows what she last asked for', () => {
  const s = setup();
  s.guard.beat({ menu: true, interactive: true });
  assert.equal(s.through(), false);
  assert.deepEqual(s.calls.filter((c) => c[0] === 'esc'), [['esc', true]]);
  // a missed "give the clicks back": the next heartbeat fixes it
  s.guard.beat({ menu: false, interactive: false });
  assert.equal(s.through(), true);
  assert.deepEqual(s.calls.filter((c) => c[0] === 'esc'), [['esc', true], ['esc', false]]);
  // already in line: nothing touched
  const before = s.calls.length;
  s.guard.beat({ menu: false, interactive: false });
  assert.equal(s.calls.length, before);
});

test('she goes quiet: the clicks go back to the other windows', () => {
  const s = setup();
  s.guard.beat({ menu: true, interactive: true });
  assert.equal(s.through(), false);
  s.advance(SILENT_MS - 1);
  s.guard.tick();
  assert.equal(s.through(), false);
  s.advance(1);
  s.guard.tick();
  assert.equal(s.through(), true);
  assert.ok(s.calls.some((c) => c[0] === 'keyboardOff'));
  assert.ok(s.calls.some((c) => c[0] === 'cmd' && c[1] === 'menu-close' && c[2]?.force));
  assert.equal(s.guard.menuOpen, false);
});

test('a forced close frees the screen at once, and reloads her only if she never answers', () => {
  let s = setup();
  s.guard.beat({ menu: true, interactive: true });
  s.guard.forceClose('tray');
  assert.equal(s.through(), true);
  assert.deepEqual(s.calls.find((c) => c[0] === 'cmd'), ['cmd', 'menu-close', { force: true }]);
  assert.ok(s.calls.some((c) => c[0] === 'keyboardOff'));
  assert.equal(s.guard.menuOpen, false);
  s.advance(500);
  s.guard.beat({ menu: false, interactive: false }); // she answered
  s.advance(FORCE_WAIT_MS);
  s.guard.tick();
  assert.ok(!s.calls.some((c) => c[0] === 'reload'));

  s = setup();
  s.guard.forceClose('shortcut');
  s.advance(FORCE_WAIT_MS);
  s.guard.tick();
  assert.deepEqual(s.calls.filter((c) => c[0] === 'reload'), [['reload']]);
});

test('Esc is only taken while the menu is open', () => {
  const s = setup();
  s.guard.menuChanged(true);
  s.guard.menuChanged(true);
  s.guard.menuChanged(false);
  assert.deepEqual(s.calls.filter((c) => c[0] === 'esc'), [['esc', true], ['esc', false]]);
});

test('open menu keeps capture even when hover interactive is false', () => {
  // After Win+L the mouse hook dies: interactive stays false while the menu is open.
  // Heartbeat must not flip click-through back on.
  const s = setup();
  s.guard.beat({ menu: true, interactive: false });
  assert.equal(s.through(), false);
  assert.equal(s.guard.menuOpen, true);
  const before = s.calls.length;
  s.guard.beat({ menu: true, interactive: false });
  assert.equal(s.through(), false);
  assert.equal(s.calls.length, before);
});

function startup(extra = {}) {
  let t = 1000;
  let through = true;
  const calls = [];
  const guard = createMenuGuard({
    now: () => t,
    clickThrough: () => through,
    setClickThrough: (on, reason) => { through = on; calls.push([on, reason]); },
    sendCommand: () => {},
    log: (line) => calls.push(['log', line]),
    ...extra,
  });
  return { guard, calls, advance: (ms) => { t += ms; }, setThrough: (v) => { through = v; }, through: () => through };
}

test('startup enforce turns click-through on unless quitSolid / keyboard / hover holds it', () => {
  let hold = true;
  const s = startup({ holdingClicks: () => hold });
  s.guard.enforce('startup');
  assert.deepEqual(s.calls, []);
  hold = false;
  s.guard.enforce('startup-2s');
  assert.deepEqual(s.calls, [[true, 'startup-2s']]);
  s.guard.beat({ interactive: true }); // her page confirms hover: left alone
  s.calls.length = 0;
  s.guard.enforce('startup-6s');
  assert.deepEqual(s.calls, []);
});

test('watchdog gives the clicks back after STUCK_MS of the window taking them unasked', () => {
  const s = startup();
  s.setThrough(false);
  s.guard.tick(); // starts counting
  s.advance(STUCK_MS - 1);
  s.guard.tick();
  assert.equal(s.through(), false);
  s.advance(1);
  s.guard.tick();
  assert.equal(s.through(), true);
  assert.deepEqual(s.calls.find((c) => c[0] === true), [true, 'watchdog']);
  assert.ok(s.calls.some((c) => c[0] === 'log' && /recovered/.test(c[1])));
});

test('watchdog leaves it alone while a menu, quitSolid or hover asks for clicks', () => {
  let hold = true;
  const s = startup({ holdingClicks: () => hold });
  s.setThrough(false);
  const quiet = (ms, beat = {}) => { s.advance(ms); s.guard.beat(beat); s.guard.tick(); }; // her heartbeat keeps coming
  s.guard.tick();
  quiet(STUCK_MS * 2);
  assert.equal(s.through(), false); // held (quitSolid / keyboard)
  hold = false;
  s.guard.beat({ menu: true, interactive: true });
  quiet(STUCK_MS * 2, { menu: true, interactive: true });
  assert.equal(s.through(), false); // menu open
});
test('tray "Destrabar clics": clears flags, closes the menu and forces click-through on', () => {
  const calls = [];
  const s = startup({
    releaseFlags: () => calls.push('release'),
    keyboardOff: () => calls.push('keyboardOff'),
    onMenu: (open) => calls.push(['menu', open]),
  });
  s.guard.beat({ menu: true, interactive: true });
  s.setThrough(false);
  s.guard.unstick();
  assert.deepEqual(calls.filter((c) => c !== 'x').slice(-3), ['release', 'keyboardOff', ['menu', false]]);
  assert.equal(s.through(), true);
  assert.equal(s.guard.menuOpen, false);
  assert.deepEqual(s.calls.filter((c) => c[0] === true).at(-1), [true, 'unstick']);
  assert.ok(s.calls.some((c) => c[0] === 'log' && /unstick/.test(c[1])));
  // hover from the old heartbeat no longer shields it
  s.guard.enforce('x');
  assert.deepEqual(s.calls.filter((c) => c[0] === true).at(-1), [true, 'x']);
});

test('tray menu has the Destrabar clics item and main wires it', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const tray = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'tray.js'), 'utf8');
  assert.match(tray, /label: t\.unstick, click: \(\) => getMenuGuard\(\)\.unstick\(\)/);
  const { TRAY } = require('../src/main/labels');
  assert.equal(TRAY.es.unstick, 'Destrabar clics');
  assert.equal(TRAY.en.unstick, 'Unstick clicks');
  assert.match(require('./main-source'), /\.\.\.overlayWin\.guardHooks/);
  const overlay = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'overlay-window.js'), 'utf8');
  for (const s of [2, 6, 15]) assert.ok(overlay.includes(String(s)));
  assert.match(overlay, /enforce\('startup-ready'\)/);
  assert.match(overlay, /enforce\('startup-loaded'\)/);
});


