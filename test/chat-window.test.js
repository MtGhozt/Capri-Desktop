'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createChatWindow, hideChatWindow, IDLE_DESTROY_MS } = require('../src/main/chat-window');
const { clampChatBounds } = require('../src/main/chat-bounds');

function fakeTimers() {
  let now = 0;
  const timers = new Map();
  let nextId = 1;
  return {
    setTimeout(fn, ms) {
      const id = nextId++;
      timers.set(id, { fn, at: now + ms });
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    tick(ms) {
      now += ms;
      for (const [id, item] of [...timers.entries()].sort((a, b) => a[1].at - b[1].at)) {
        if (item.at > now) continue;
        timers.delete(id);
        item.fn();
      }
    },
  };
}

function fakeBrowserWindow() {
  class FakeWindow {
    constructor() {
      this.destroyed = false;
      this.visible = false;
      this.focuses = 0;
      this.handlers = {};
      this.webContents = { isLoading: () => false };
    }
    isDestroyed() { return this.destroyed; }
    isVisible() { return this.visible; }
    focus() { this.focuses += 1; }
    show() {
      this.visible = true;
      this.handlers.show?.forEach((fn) => fn());
    }
    hide() {
      this.visible = false;
      this.handlers.hide?.forEach((fn) => fn());
    }
    destroy() {
      this.destroyed = true;
      this.visible = false;
      this.handlers.closed?.forEach((fn) => fn());
    }
    on(name, fn) { (this.handlers[name] ||= []).push(fn); }
    once(name, fn) { this.on(name, fn); }
    loadURL(url) { this.url = url; }
  }
  return { FakeWindow };
}

const displays = [
  { id: 1, primary: true, workArea: { x: 0, y: 0, width: 1920, height: 1040 }, bounds: { x: 0, y: 0, width: 1920, height: 1080 } },
  { id: 2, primary: false, workArea: { x: 1920, y: 0, width: 1280, height: 720 }, bounds: { x: 1920, y: 0, width: 1280, height: 800 } },
];

test('fence parser: text, code, language, unclosed fence', async () => {
  const { parseFences } = await import('../src/renderer/js/chat-fences.js');
  assert.deepEqual(parseFences('hola'), [{ type: 'text', text: 'hola' }]);
  assert.deepEqual(parseFences('mira\n```\nconst a = 1;\n```\nfin'), [
    { type: 'text', text: 'mira' },
    { type: 'code', lang: '', text: 'const a = 1;' },
    { type: 'text', text: 'fin' },
  ]);
  assert.deepEqual(parseFences('```js\nconst a = 1;\n```'), [
    { type: 'code', lang: 'js', text: 'const a = 1;' },
  ]);
  assert.deepEqual(parseFences('antes\n```python\nprint(1)'), [
    { type: 'text', text: 'antes' },
    { type: 'code', lang: 'python', text: 'print(1)' },
  ]);
});

test('destroy skipped with dirty input', async () => {
  const timers = fakeTimers();
  const { FakeWindow } = fakeBrowserWindow();
  const win = createChatWindow({
    BrowserWindow: FakeWindow,
    existing: null,
    url: 'capri://app/src/renderer/chat.html',
    hasUnsaved: async () => true,
    setTimeoutFn: timers.setTimeout,
    clearTimeoutFn: timers.clearTimeout,
    idleMs: IDLE_DESTROY_MS,
  });
  win.handlers['ready-to-show']?.forEach((fn) => fn());
  hideChatWindow(win);
  timers.tick(IDLE_DESTROY_MS);
  await Promise.resolve();
  assert.equal(win.destroyed, false);
});

test('chat bounds stay on the saved display and fall back to primary', () => {
  const kept = clampChatBounds(
    { x: 5000, y: -40, width: 420, height: 620, displayId: 2 },
    displays,
  );
  assert.equal(kept.displayId, 2);
  assert.ok(kept.x >= 1920 && kept.x + kept.width <= 3200);
  assert.ok(kept.y >= 0 && kept.y + kept.height <= 720);

  const gone = clampChatBounds(
    { x: 2400, y: 10, width: 420, height: 620, displayId: 9 },
    displays,
  );
  assert.equal(gone.displayId, 1);
  assert.ok(gone.x >= 0 && gone.x + gone.width <= 1920);

  const fresh = clampChatBounds(null, displays);
  assert.equal(fresh.width, 420);
  assert.equal(fresh.height, 620);
  assert.ok(fresh.y >= 160);
});

test('chat window uses translucent frameless options without shadow', () => {
  let captured = null;
  class FakeWindow {
    constructor(opts) {
      captured = opts;
      this.webContents = { isLoading: () => false };
    }
    isDestroyed() { return false; }
    on() {}
    once() {}
    loadURL() {}
  }
  createChatWindow({ BrowserWindow: FakeWindow, existing: null });
  assert.equal(captured.transparent, true);
  assert.equal(captured.backgroundColor, '#00000000');
  assert.equal(captured.frame, false);
  assert.equal(captured.hasShadow, false);
  assert.equal(captured.resizable, true);
});
