'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { modelForProvider } = require('./chat-models');
const { PROVIDERS } = require('./chat-providers');
const { createIdleTimer, idleMs } = require('./idle-sleep');

function defaultBin() {
  const name = process.platform === 'win32' ? 'lms.exe' : 'lms';
  return path.join(os.homedir(), '.lmstudio', 'bin', name);
}

// exists / run / probe / log are injectable so the idle sleep can be unit-tested.
function createLms({
  loadConfig, onStatus, exists = fs.existsSync, run: runOverride, probe: probeOverride, log = console.log,
}) {
  let status = 'booting'; // 'booting' | 'ready' | 'failed' | 'asleep' (idle: the model was released)
  let startedByCapri = false;
  let ready = null;

  function emit(next) {
    status = next;
    onStatus?.(next);
  }

  function cfg() {
    return loadConfig().llm || {};
  }

  function binPath() {
    return cfg().lmsPath || defaultBin();
  }

  function baseUrl() {
    return String(cfg().baseUrl || 'http://localhost:1235/v1').replace(/\/$/, '');
  }

  async function probe() {
    if (probeOverride) return probeOverride();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1500);
    try {
      const res = await fetch(`${baseUrl()}/models`, { signal: ctrl.signal });
      return res.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  function run(args, opts = {}) {
    return (runOverride || spawnRun)(args, opts);
  }

  function spawnRun(args, { timeoutMs = 60000, detached = false } = {}) {
    const bin = binPath();
    return new Promise((resolve) => {
      let child;
      try {
        child = spawn(bin, args, {
          windowsHide: true,
          stdio: 'ignore',
          detached,
        });
      } catch (err) {
        resolve({ ok: false, error: err.message });
        return;
      }
      if (detached) {
        child.unref();
        resolve({ ok: true });
        return;
      }
      const timer = setTimeout(() => {
        try { child.kill(); } catch { /* already gone */ }
        resolve({ ok: false, error: 'timeout' });
      }, timeoutMs);
      child.on('error', (err) => {
        clearTimeout(timer);
        resolve({ ok: false, error: err.message });
      });
      child.on('exit', (code) => {
        clearTimeout(timer);
        resolve({ ok: code === 0, code });
      });
    });
  }

  async function waitForModels(deadline) {
    while (Date.now() < deadline) {
      if (await probe()) return true;
      await new Promise((r) => setTimeout(r, 1000));
    }
    return false;
  }

  // Boots the local server if needed and loads the model: the shared half of start() and
  // reload().
  async function loadModel() {
    if (!exists(binPath())) {
      emit('failed');
      return 'failed';
    }
    emit('booting');
    const llm = cfg();
    const timeout = Number(llm.bootTimeoutMs) || 120000;
    const deadline = Date.now() + timeout;
    const server = await run(['server', 'start'], { detached: true });
    if (!server.ok) {
      emit('failed');
      return 'failed';
    }
    startedByCapri = true;

    if (!(await waitForModels(deadline))) {
      emit('failed');
      return 'failed';
    }

    const model = modelForProvider(llm, 'local', PROVIDERS);
    const ctx = String(llm.contextLength || 8192);
    const gpu = String(llm.gpu || 'max');
    const loaded = await run(
      ['load', model, '--context-length', ctx, '--gpu', gpu, '-y'],
      { timeoutMs: Math.max(5000, deadline - Date.now()) },
    );
    if (!loaded.ok) {
      emit('failed');
      return 'failed';
    }
    if (!(await waitForModels(deadline))) {
      emit('failed');
      return 'failed';
    }
    emit('ready');
    return 'ready';
  }

  function start() {
    idle.start();
    ready = (async () => {
      const llm = cfg();
      if (llm.autoStart === false) {
        emit(await probe() ? 'ready' : 'failed');
        return status;
      }
      if (await probe()) {
        emit('ready');
        return 'ready';
      }
      return loadModel();
    })();
    return ready;
  }

  // Game mode took the model out of VRAM; this puts back the one she had.
  function reload() {
    ready = loadModel();
    return ready;
  }

  // Every use of the local model goes through here: it counts as activity, and a model that went
  // to sleep is loaded again first.
  function whenReady() {
    idle.touch();
    if (status === 'asleep') return reload();
    return ready || Promise.resolve(status);
  }

  const idleEnabled = () => idleMs(cfg().idleUnloadMin) > 0;

  // Idle for llm.idleUnloadMin (30 by default): release RAM/VRAM, but only a model Capri loaded
  // itself. Any failure just leaves it loaded.
  async function sleep() {
    if (!startedByCapri || status !== 'ready' || !idleEnabled() || !exists(binPath())) return false;
    const out = await run(['unload', '--all'], { timeoutMs: 20000 });
    if (!out.ok) return false;
    status = 'asleep';
    log('lms model released after idle');
    return true;
  }

  const idle = createIdleTimer({
    idleMs: () => idleMs(cfg().idleUnloadMin),
    busy: () => status !== 'ready' || !startedByCapri,
    onIdle: () => { sleep().catch(() => {}); },
  });

  // The CLI is what boots it: no lms.exe, no local model to wait for.
  function installed() {
    return exists(binPath());
  }

  function unload() {
    idle.stop();
    if (!startedByCapri) return;
    const bin = binPath();
    if (!exists(bin)) return;
    try {
      spawnSync(bin, ['unload', '--all'], { windowsHide: true, timeout: 12000, stdio: 'ignore' });
    } catch (err) {
      console.error('[capri] lms unload:', err.message);
    }
  }

  // Game mode: also frees a model the user had loaded before Capri started. Kept async so
  // unloading never freezes her window (it can take a few seconds).
  async function unloadAll() {
    const bin = binPath();
    if (!exists(bin)) return { ok: false, error: 'lms not found' };
    return run(['unload', '--all'], { timeoutMs: 20000 });
  }

  return {
    start,
    reload,
    whenReady,
    installed,
    unload,
    unloadAll,
    sleep,
    idleEnabled,
    status: () => status,
    get startedByCapri() { return startedByCapri; },
  };
}

module.exports = { createLms };
