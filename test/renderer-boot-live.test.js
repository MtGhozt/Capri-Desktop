'use strict';

// Execute overlay boot() with a stub DOM / host. Regex source checks live in renderer-boot.test.js.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let reduceMotion = true;
let bootSeq = 0;
const APP = pathToFileURL(path.join(__dirname, '..', 'src', 'renderer', 'js', 'app.js')).href;

globalThis.matchMedia = () => ({
  get matches() { return reduceMotion; },
  addEventListener() {},
  removeEventListener() {},
});

function fake2d() {
  return {
    drawImage() {},
    getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w) * Math.max(1, h) * 4) }),
    setTransform() {}, clearRect() {}, save() {}, restore() {}, translate() {}, rotate() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, ellipse() {}, fill() {}, stroke() {},
    fillRect() {}, fillStyle: '', strokeStyle: '', lineWidth: 0, globalCompositeOperation: '',
  };
}

function fakeGl() {
  return {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4,
    ARRAY_BUFFER: 5, STATIC_DRAW: 6, FLOAT: 7, TEXTURE_2D: 8, RGBA: 9, UNSIGNED_BYTE: 10,
    UNPACK_PREMULTIPLY_ALPHA_WEBGL: 11, LINEAR: 12, CLAMP_TO_EDGE: 13, COLOR_BUFFER_BIT: 14,
    TRIANGLE_STRIP: 15,
    createProgram: () => ({}), createShader: () => ({}), shaderSource() {}, compileShader() {},
    getShaderParameter: () => true, getShaderInfoLog: () => '', attachShader() {}, linkProgram() {},
    getProgramParameter: () => true, getProgramInfoLog: () => '', useProgram() {},
    createBuffer: () => ({}), bindBuffer() {}, bufferData() {}, getAttribLocation: () => 0,
    enableVertexAttribArray() {}, vertexAttribPointer() {}, getUniformLocation: () => ({}),
    createTexture: () => ({}), bindTexture() {}, pixelStorei() {}, texImage2D() {}, texParameteri() {},
    uniform1i() {}, uniform1f() {}, uniform2f() {}, uniform3f() {}, uniform4f() {},
    clearColor() {}, viewport() {}, clear() {}, drawArrays() {},
  };
}

function makeNode(id = '') {
  const kids = new Map();
  const node = {
    id,
    hidden: false,
    offsetWidth: 320,
    offsetHeight: 180,
    style: { setProperty() {} },
    dataset: {},
    className: '',
    classList: {
      add() {}, remove() {}, toggle() {}, contains: () => false,
    },
    addEventListener() {},
    removeEventListener() {},
    appendChild(child) { return child; },
    append() {},
    replaceChildren() {},
    setAttribute() {},
    getAttribute: () => null,
    querySelector(sel) {
      if (!kids.has(sel)) kids.set(sel, makeNode(String(sel)));
      return kids.get(sel);
    },
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 100, bottom: 40, width: 100, height: 40 }),
    getContext: (kind) => (kind === 'webgl' ? fakeGl() : fake2d()),
    focus() {},
    textContent: '',
    scrollTop: 0,
    scrollHeight: 0,
    width: 300,
    height: 150,
  };
  return node;
}

function installDom() {
  const nodes = new Map();
  const ids = ['fx', 'chip', 'mask', 'panel', 'ticker', 'bubble', 'app-menu', 'dormant', 'drone', 'vhs', 'capri', 'sprite'];
  for (const id of ids) nodes.set(id, makeNode(id));
  const queried = new Map();
  globalThis.innerWidth = 1920;
  globalThis.innerHeight = 1080;
  globalThis.devicePixelRatio = 1;
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};
  globalThis.getComputedStyle = () => ({ opacity: '1' });
  globalThis.Image = class {
    constructor() {
      this.complete = false;
      this.naturalWidth = 240;
      this.naturalHeight = 420;
      this.width = 240;
      this.height = 420;
    }
    set src(value) {
      this._src = value;
      queueMicrotask(() => {
        if (String(value).includes('capri-full')) {
          this.complete = true;
          this.onload?.();
        } else this.onerror?.(new Error('skip'));
      });
    }
    get src() { return this._src; }
  };
  globalThis.document = {
    documentElement: { lang: 'es' },
    body: makeNode('body'),
    fonts: { load: async () => [] },
    getElementById: (id) => nodes.get(id) || null,
    createElement: (tag) => makeNode(tag),
    querySelector(sel) {
      if (!queried.has(sel)) queried.set(sel, makeNode(String(sel)));
      return queried.get(sel);
    },
    addEventListener() {},
  };
  globalThis.window = globalThis;
  globalThis.addEventListener = () => {};
  if (!globalThis.navigator?.getGamepads) {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { getGamepads: () => [] },
    });
  }
  return nodes;
}

function makeHost(config) {
  const listeners = {};
  const host = {
    getConfig: async () => config,
    listSounds: async () => [],
    getMenu: async () => ({ about: { version: '0.5.0' } }),
    setConfig: async () => ({}),
    rendererLog() {},
    windowsNow: async () => null,
    greet: async () => ({ skipped: true }),
    hooksStatus: async () => ({ installed: true }),
    llmStatus: async () => 'ready',
    cursor: async () => null,
    on(name, fn) { listeners[name] = fn; },
  };
  for (const name of [
    'onClaudeEvent', 'onWindows', 'onResize', 'onConfig', 'onVoice', 'onChatToken',
    'onChatDone', 'onChatError', 'onLlmBoot', 'onCommand',
  ]) {
    host[name] = (fn) => { listeners[name] = fn; };
  }
  for (const name of [
    'interruptVoice', 'chatVisible', 'menuOpen', 'menuAction', 'setInteractive',
    'rearm', 'beat', 'setFolded', 'pttStart', 'pttStop', 'appFxHit',
  ]) {
    host[name] = () => {};
  }
  host.menuAction = async () => ({});
  return { host, listeners };
}

function baseConfig(over = {}) {
  return {
    lang: 'en',
    visible: false,
    scale: 0.6,
    wander: true,
    possess: true,
    rest: 'taskbar',
    muted: true,
    floorGap: 40,
    welcomed: true,
    userName: 'Mati',
    linked: true,
    guide: { extras: true },
    ui: { theme: 'cyberpunk', logLines: 4 },
    fx: { scanlines: true, glitch: true },
    idle: { dormantAfterMs: 60_000 },
    voice: { replyMode: 'blips', tts: 'off' },
    llm: { provider: 'gemini' },
    ...over,
  };
}

async function bootOverlay(t, config) {
  const nodes = installDom();
  const { host, listeners } = makeHost(config);
  globalThis.host = host;
  const errors = [];
  const origErr = console.error;
  console.error = (...args) => { errors.push(args.map(String).join(' ')); };
  const timers = [];
  const origInterval = globalThis.setInterval;
  const origTimeout = globalThis.setTimeout;
  globalThis.setInterval = (fn, ms, ...rest) => {
    const id = origInterval(fn, ms, ...rest);
    timers.push(id);
    return id;
  };
  t.after(() => {
    console.error = origErr;
    for (const id of timers) clearInterval(id);
    globalThis.setInterval = origInterval;
    globalThis.setTimeout = origTimeout;
  });
  await import(`${APP}?boot=${++bootSeq}`);
  const t0 = Date.now();
  while (!listeners.onConfig && Date.now() - t0 < 3000) {
    await new Promise((r) => setImmediate(r));
  }
  await new Promise((r) => setImmediate(r));
  return { nodes, host, listeners, errors };
}

test('boot() finishes without TDZ or null crashes and applies config.lang', async (t) => {
  const { errors, nodes } = await bootOverlay(t, baseConfig({ lang: 'en' }));
  assert.equal(errors.filter((e) => /boot failed|ReferenceError/.test(e)).length, 0, errors.join('\n'));
  assert.equal(document.documentElement.lang, 'en');
  assert.ok(nodes.get('bubble'));
});

test('visible:false boot stows her into the biochip', async (t) => {
  const { nodes, errors } = await bootOverlay(t, baseConfig({ visible: false }));
  assert.equal(errors.filter((e) => /boot failed/.test(e)).length, 0, errors.join('\n'));
  assert.equal(nodes.get('capri').hidden, true);
  assert.equal(nodes.get('chip').hidden, false);
});

test('onConfig live-updates lang and theme after boot', async (t) => {
  const { listeners, nodes, errors } = await bootOverlay(t, baseConfig({ lang: 'en', ui: { theme: 'cyberpunk' } }));
  assert.equal(typeof listeners.onConfig, 'function');
  listeners.onConfig(baseConfig({ lang: 'es', ui: { theme: 'capri', logLines: 4 }, visible: false }));
  assert.equal(document.documentElement.lang, 'es');
  assert.equal(nodes.get('app-menu').dataset.theme, 'capri');
  assert.equal(errors.filter((e) => /boot failed|ReferenceError/.test(e)).length, 0, errors.join('\n'));
});
