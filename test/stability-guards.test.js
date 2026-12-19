'use strict';

// P1 stability: dead overlay/webContents sends, voice WS connect races, boot image faults,
// chip/drone animation timers, localized bubble offline fallback.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (...parts) => fs.readFileSync(path.join(__dirname, '..', ...parts), 'utf8');
const root = path.join(__dirname, '..');
const main = require('./main-source');

test('overlay IPC and sends skip destroyed windows', () => {
  const ow = read('src', 'main', 'overlay-window.js');
  assert.match(ow, /function sendToOverlay\(/);
  assert.match(ow, /wc\.isDestroyed/);
  const fit = ow.slice(ow.indexOf('function fitOverlay'), ow.indexOf('function sendCommand'));
  assert.match(fit, /sendToOverlay\('overlay:resize'/);
  assert.doesNotMatch(fit, /webContents\.send\('overlay:resize'/);
  const sendCmd = ow.slice(ow.indexOf('function sendCommand'), ow.indexOf('function setClickThrough'));
  assert.match(sendCmd, /sendToOverlay\('capri:command'/);

  const overlayIpc = read('src', 'main', 'ipc-overlay.js');
  assert.match(overlayIpc, /isDestroyed\(\)/);

  const settingsIpc = read('src', 'main', 'ipc-settings.js');
  const guide = settingsIpc.slice(settingsIpc.indexOf("ipcMain.handle('guide:tray'"));
  assert.match(guide, /isDestroyed\(\)/);
  const art = settingsIpc.slice(settingsIpc.indexOf("ipcMain.handle('art:capture'"));
  assert.match(art, /wc\.isDestroyed/);

  const turn = read('src', 'main', 'turn.js');
  assert.doesNotMatch(turn, /getOverlay\(\)\??\.webContents\.send/);
  assert.match(turn, /function sendOverlay\(/);

  assert.match(main, /sendToOverlay\(/);
  const say = main.slice(main.indexOf('function sayWithoutLlm'), main.indexOf('function commentRange'));
  assert.doesNotMatch(say, /overlay\.webContents\.send/);
});

test('voice connect does not open a second socket while CONNECTING', () => {
  const voice = read('src', 'main', 'voice.js');
  const connect = voice.slice(voice.indexOf('function connect()'), voice.indexOf('function crashed'));
  assert.match(connect, /readyState\s*===\s*0/);
});

test('boot keeps going when pose or cutin assets fail to load', () => {
  const app = read('src', 'renderer', 'js', 'app.js');
  const boot = app.slice(app.indexOf('async function boot()'), app.indexOf('boot().catch'));
  assert.match(boot, /poses\/\$\{name\}`\)[\s\S]*?\.catch\(\(\) => \[name, null\]\)/);
  assert.match(boot, /cutin-\$\{name\}\.png`\)\.catch\(\(\) => null\)/);
});

test('chip cancels pending animation frames on hide', () => {
  const chip = read('src', 'renderer', 'js', 'chip.js');
  assert.match(chip, /cancelAnimationFrame/);
});

test('drone show clears a pending hide timer', async () => {
  const { createDrone } = await import('../src/renderer/js/drone.js');
  const canvas = { width: 64, height: 64, style: {}, classList: { _c: new Set(), add(...a) { a.forEach((x) => this._c.add(x)); }, remove(...a) { a.forEach((x) => this._c.delete(x)); } }, hidden: true,
    getContext: () => ({ clearRect() {}, save() {}, restore() {}, translate() {}, rotate() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, ellipse() {}, fill() {}, stroke() {},
      fillStyle: '', strokeStyle: '', lineWidth: 0 }) };
  const drone = createDrone(canvas, { reducedMotion: true });
  drone.show();
  drone.hide();
  drone.show();
  await new Promise((resolve) => setTimeout(resolve, 220));
  assert.equal(canvas.hidden, false);
});

test('bubble offline fallback uses localized lines', () => {
  const bubble = read('src', 'renderer', 'js', 'bubble.js');
  const labels = read('src', 'renderer', 'js', 'ui-labels.js');
  assert.doesNotMatch(bubble, /^const OFFLINE =/m);
  assert.match(bubble, /pickUi\(this\.lang\)\.bubble\.offlineLines/);
  assert.match(labels, /offlineLines:/);
});