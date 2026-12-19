'use strict';

// Sidecar WebSocket: reconnect after close, CONNECTING/OPEN duplicate guard, stop cancels retry.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

function setup(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-voice-ws-'));
  const dir = path.join(home, 'voice');
  fs.mkdirSync(path.join(dir, '.venv', 'Scripts'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.venv', 'Scripts', 'python.exe'), '');
  fs.writeFileSync(path.join(dir, 'server.py'), '');
  const children = [];
  const sockets = [];
  const spawn = (cmd) => {
    const child = new EventEmitter();
    if (cmd === 'taskkill') return child;
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.pid = 2000 + children.length;
    child.kill = () => {};
    children.push(child);
    return child;
  };
  class FakeSocket extends EventEmitter {
    constructor(url) {
      super();
      this.url = url;
      this.readyState = 0;
      sockets.push(this);
    }
    addEventListener(name, fn) { this.on(name, fn); }
    send() {}
    close() {
      this.readyState = 3;
      this.emit('close');
    }
  }
  const savedWs = globalThis.WebSocket;
  globalThis.WebSocket = FakeSocket;
  const load = Module._load;
  Module._load = function stub(request, ...rest) {
    if (request === 'electron') return { app: { getPath: () => home, isPackaged: true } };
    if (request === 'node:child_process') return { spawn, spawnSync: spawn };
    return load.call(this, request, ...rest);
  };
  t.after(() => {
    globalThis.WebSocket = savedWs;
    Module._load = load;
    for (const name of ['../src/main/voice', '../src/main/log']) {
      try { delete require.cache[require.resolve(name)]; } catch { /* gone */ }
    }
    fs.rmSync(home, { recursive: true, force: true });
  });
  for (const name of ['../src/main/voice', '../src/main/log']) delete require.cache[require.resolve(name)];
  const voice = require('../src/main/voice').createVoice({
    root: home,
    loadConfig: () => ({ voice: { dir } }),
    onEvent() {},
  });
  return { voice, children, sockets };
}

test('close schedules reconnect; the timer opens a new socket', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { voice, children, sockets } = setup(t);
  voice.start();
  t.mock.timers.tick(800);
  assert.equal(sockets.length, 1);
  sockets[0].readyState = 1;
  sockets[0].emit('open');
  sockets[0].readyState = 3;
  sockets[0].emit('close');
  assert.equal(sockets.length, 1);
  t.mock.timers.tick(500);
  assert.equal(sockets.length, 2);
  voice.stop();
  children[0].emit('exit', 0);
});

test('error then close reconnects; CONNECTING/OPEN does not open a duplicate', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { voice, children, sockets } = setup(t);
  voice.start();
  t.mock.timers.tick(800);
  assert.equal(sockets.length, 1);
  assert.equal(sockets[0].readyState, 0);
  children[0].stdout.emit('data', 'CAPRI_VOICE_READY\n');
  assert.equal(sockets.length, 1, 'readyState 0 must not open a second socket');

  sockets[0].readyState = 1;
  sockets[0].emit('open');
  children[0].stdout.emit('data', 'CAPRI_VOICE_READY\n');
  assert.equal(sockets.length, 1, 'readyState 1 must not open a second socket');

  sockets[0].emit('error');
  sockets[0].readyState = 3;
  sockets[0].emit('close');
  t.mock.timers.tick(500);
  assert.equal(sockets.length, 2);
  voice.stop();
  children[0].emit('exit', 0);
});

test('stop cancels a pending reconnect', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { voice, children, sockets } = setup(t);
  voice.start();
  t.mock.timers.tick(800);
  sockets[0].readyState = 1;
  sockets[0].emit('open');
  sockets[0].readyState = 3;
  sockets[0].emit('close');
  voice.stop();
  t.mock.timers.tick(500);
  assert.equal(sockets.length, 1);
  children[0].emit('exit', 0);
});
