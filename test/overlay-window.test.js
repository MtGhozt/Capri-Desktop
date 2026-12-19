'use strict';

// Click-through transitions and fitOverlay bounds, with Electron stubbed.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

function setup(t, { rest = 'taskbar', display } = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-overlay-'));
  const ignore = [];
  const bounds = [];
  const sent = [];
  const overlay = {
    destroyed: false,
    visible: true,
    isDestroyed() { return this.destroyed; },
    isVisible() { return this.visible; },
    setIgnoreMouseEvents(on, opts) { ignore.push([on, opts || null]); },
    setBounds(area) { bounds.push({ ...area }); this._bounds = { ...area }; },
    getBounds() { return this._bounds || { x: 0, y: 0, width: 1920, height: 1080 }; },
    setAlwaysOnTop() {},
    setFocusable() {},
    show() {},
    showInactive() {},
    focus() {},
    moveTop() {},
    getNativeWindowHandle: () => Buffer.alloc(8),
    webContents: {
      isDestroyed: () => false,
      send(channel, payload) { sent.push([channel, payload]); },
    },
  };
  const displays = display || [{
    id: 1,
    scaleFactor: 1.5,
    bounds: { x: 0, y: 0, width: 1920, height: 1080 },
    workArea: { x: 0, y: 0, width: 1920, height: 1040 },
  }];
  let cursor = { x: 100, y: 100 };
  const handlers = {};
  const electron = {
    app: { getPath: () => home, isPackaged: false },
    BrowserWindow: function BrowserWindow() {},
    screen: {
      getAllDisplays: () => displays,
      getPrimaryDisplay: () => displays[0],
      getCursorScreenPoint: () => cursor,
    },
    protocol: { handle() {} },
    net: { fetch: async () => new Response('') },
    globalShortcut: { register: () => true, unregister() {} },
    ipcMain: { handle(name, fn) { handlers[name] = fn; }, on() {} },
  };
  const load = Module._load;
  Module._load = function stub(request, ...restArgs) {
    if (request === 'electron') return electron;
    return load.call(this, request, ...restArgs);
  };
  t.after(() => {
    Module._load = load;
    for (const name of [
      '../src/main/overlay-window', '../src/main/config', '../src/main/log',
      '../src/main/windows', '../src/main/drag-display', '../src/main/win-trace',
    ]) {
      try { delete require.cache[require.resolve(name)]; } catch { /* gone */ }
    }
    fs.rmSync(home, { recursive: true, force: true });
  });
  for (const name of ['../src/main/overlay-window', '../src/main/config', '../src/main/log']) {
    delete require.cache[require.resolve(name)];
  }
  const config = require('../src/main/config');
  config.save({ rest, displayId: displays[0].id });
  let menuOpen = false;
  let gameOn = false;
  const api = require('../src/main/overlay-window').createOverlayWindow({
    root: home,
    userSoundsDir: () => home,
    DEV: false,
    demoSteps: [],
    gameQuiet: { active: () => gameOn },
    chatVisible: { get: () => false, set() {} },
    getOverlay: () => overlay,
    setOverlay() {},
    getSettingsWindow: () => null,
    getMenuGuard: () => ({
      get menuOpen() { return menuOpen; },
      forceClose() { menuOpen = false; },
      enforce() {},
      tick() {},
    }),
    getRendererRecover: () => ({ gone() {}, unresponsive() {}, reset() {} }),
    getSystemFlow: () => ({ cancel() {} }),
    getLlm: () => null,
    getLastWindows: () => null,
    getVoiceQueue: () => [],
    setVoiceQueue() {},
    getMenuGuardTimer: () => 1,
    setMenuGuardTimer() {},
    rebuildTray() {},
  });
  return {
    api, overlay, ignore, bounds, sent, handlers, config,
    setMenuOpen: (on) => { menuOpen = on; },
    setGame: (on) => { gameOn = on; },
    setCursor: (pt) => { cursor = pt; },
  };
}

test('click-through follows interactive, menu, quit, game, fold and unlock', (t) => {
  const s = setup(t);
  s.api.setClickThrough(true, 'startup');
  assert.deepEqual(s.ignore.at(-1), [true, { forward: true }]);

  s.api.setClickThrough(false, 'hover-on');
  assert.deepEqual(s.ignore.at(-1), [false, null]);

  s.api.setClickThrough(true, 'hover-off');
  assert.deepEqual(s.ignore.at(-1), [true, { forward: true }]);

  s.setMenuOpen(true);
  s.api.setClickThrough(true, 'menu-open');
  assert.deepEqual(s.ignore.at(-1), [false, null]);
  s.setMenuOpen(false);
  s.api.setClickThrough(true, 'menu-close');
  assert.deepEqual(s.ignore.at(-1), [true, { forward: true }]);

  s.api.setQuitSolidFlag(true);
  s.api.setClickThrough(true, 'quit');
  assert.deepEqual(s.ignore.at(-1), [false, null]);
  s.api.setQuitSolidFlag(false);

  s.api.setClickThrough(false, 'hover-on');
  s.setGame(true);
  s.api.setClickThrough(false, 'game');
  assert.deepEqual(s.ignore.at(-1), [true, { forward: true }]);
  s.setGame(false);

  s.api.setClickThrough(false, 'fold');
  s.api.resetOverlayInput('fold');
  assert.deepEqual(s.ignore.at(-1), [false, null]);

  t.mock.timers.enable({ apis: ['setTimeout'] });
  s.api.recoverAfterUnlock('unlock');
  assert.ok(s.ignore.some((c) => c[0] === false));
  t.mock.timers.tick(1);
  assert.deepEqual(s.ignore.at(-1), [true, { forward: true }]);
});

test('fitOverlay uses taskbar bounds, workArea, and DPI drag mapping', (t) => {
  const s = setup(t, { rest: 'taskbar' });
  const area = s.api.overlayArea();
  assert.deepEqual(area.area, { x: 0, y: 1, width: 1920, height: 1079 });
  assert.equal(area.gap, 40);
  s.api.fitOverlay();
  assert.deepEqual(s.bounds.at(-1), area.area);
  assert.deepEqual(s.sent.at(-1), ['overlay:resize', { width: 1920, height: 1079, gap: 40 }]);

  s.config.save({ rest: 'corner' });
  const corner = s.api.overlayArea();
  assert.deepEqual(corner.area, { x: 0, y: 0, width: 1920, height: 1040 });
  assert.equal(corner.gap, 0);
  s.api.fitOverlay();
  assert.deepEqual(s.bounds.at(-1), corner.area);

  s.overlay.setBounds({ x: 0, y: 0, width: 1920, height: 1080 });
  s.setCursor({ x: 300, y: 150, physical: true });
  const local = s.handlers['overlay:drag-display'](null, { dragging: true });
  assert.equal(local.x, 200);
  assert.equal(local.y, 100);
});
