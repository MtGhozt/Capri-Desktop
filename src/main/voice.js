'use strict';

const { spawn, spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { app } = require('electron');
const { sidecarConfig } = require('./voice-config');
const { logLines, voiceLogPath } = require('./log');
const { missingVcRuntime } = require('./vc-runtime');

const PORT = 47824;
const RESTART_MS = 3000;
const CRASH_WINDOW_MS = 10 * 60_000;
const MAX_CRASHES = 3; // this many in the window: she stops trying and says so

function pythonExe(dir) {
  return path.join(dir, '.venv', process.platform === 'win32' ? 'Scripts' : 'bin', 'python.exe');
}

function unixPython(dir) {
  return path.join(dir, '.venv', 'bin', 'python');
}

function resolvePython(dir) {
  const win = pythonExe(dir);
  if (fs.existsSync(win)) return win;
  const nix = unixPython(dir);
  if (fs.existsSync(nix)) return nix;
  return null;
}

function killProc(pid) {
  const n = Number(pid);
  if (!n || n <= 0 || n === process.pid) return;
  if (process.platform === 'win32') {
    spawn('taskkill', ['/PID', String(n), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    return;
  }
  try { process.kill(n, 'SIGTERM'); } catch { /* already gone */ }
}

// The same taskkill voice.stop() uses, but waited on: a leftover that still holds the OmniVoice
// lock would delete the new sidecar's lock when it finally exits.
function killProcNow(pid) {
  const n = Number(pid);
  if (!n || n <= 0 || n === process.pid) return false;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(n), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  } else {
    try { process.kill(n, 'SIGTERM'); } catch { /* already gone */ }
  }
  return true;
}

// A sidecar left over from a crash still holds models/.omnivoice.lock, so the new one would wait
// and load the clone twice. Both files name its pid; they are written by the sidecar itself.
function stopLeftoverVoice(dir, { kill = killProcNow } = {}) {
  if (!dir) return false;
  const files = ['.server.pid', '.omnivoice.lock'].map((name) => path.join(dir, 'models', name));
  const bootedAt = Date.now() - os.uptime() * 1000; // older than this boot: a recycled pid, not ours
  const pids = new Set();
  for (const file of files) {
    try {
      if (fs.statSync(file).mtimeMs < bootedAt) continue;
      const pid = parseInt(fs.readFileSync(file, 'utf8').trim().split('\n')[0], 10);
      if (Number.isInteger(pid) && pid > 0 && pid !== process.pid) pids.add(pid);
    } catch { /* missing file */ }
  }
  for (const pid of pids) kill(pid);
  for (const file of files) {
    try { fs.rmSync(file, { force: true }); } catch { /* locked for a moment */ }
  }
  return pids.size > 0;
}

function resolveVoiceDir(root, cfg) {
  const raw = cfg?.voice?.dir;
  if (raw != null && String(raw).trim()) return path.resolve(String(raw).trim());
  if (!app.isPackaged) return path.join(root, 'voice');
  return null;
}

// A folder can only run her voice with server.py and its own .venv (setup.ps1 makes both).
function checkVoiceDir(raw) {
  const dir = path.resolve(String(raw || '').trim());
  if (!fs.existsSync(path.join(dir, 'server.py')) || !resolvePython(dir)) {
    return { ok: false, message: require('./speech-lang').say('Falta instalar la voz: corré setup.ps1 en esa carpeta.', 'Voice is not installed: run setup.ps1 in that folder.') };
  }
  return { ok: true, dir };
}

function createVoice({ root, loadConfig, onEvent, markNoticeShown, missingVc = missingVcRuntime }) {
  let child = null;
  let ws = null;
  let token = null;
  let devices = [];
  let connecting = false;
  let stopped = false;
  let retries = 0;
  let sleeping = false;
  let wakeMuted = false; // fullscreen game: no wake word; PTT still works
  let greetItems = [];
  let pendingGreet = null; // the boot hello when the socket was not open yet
  let forced = false; // started by game mode's end even with the mic off
  let crashes = [];
  let restartTimer = null;
  let stopping = null;
  let missing = false; // one bubble line per session, not one per Ctrl+Alt+V
  let vcShown = false; // one "install VC++" line per session, not one per wake retry
  const logFile = voiceLogPath();

  function emit(payload) {
    if (payload?.type === 'devices' && Array.isArray(payload.devices)) {
      devices = payload.devices;
    }
    onEvent?.(payload);
  }

  function skip(message) {
    logLines(logFile, `[capri] ${message}`);
    console.log(`[capri] ${message}`);
    emit({ type: 'voice-failed' });
  }

  // No voice.dir / no .venv: Ctrl+Alt+V and the wake word cannot do anything, so say it once
  // instead of only writing it to voice.log. The technical detail stays in the log.
  function voiceMissing(message) {
    logLines(logFile, `[capri] ${message}`);
    console.log(`[capri] ${message}`);
    if (missing) return;
    missing = true;
    if (loadConfig()?.voice?.noticeShown) return;
    markNoticeShown?.();
    emit({ type: 'voice-missing' });
  }

  // No VC++ x64: onnxruntime and ctranslate2 cannot load, so neither the wake word nor STT
  // will work. Say it once per session; the sidecar reports the same thing from its DLL errors.
  function vcMissing() {
    if (vcShown) return;
    vcShown = true;
    emit({ type: 'vc-missing' });
  }

  // Ajustes › Oído › Probar micrófono: the sidecar records ~3 s and answers with what Whisper heard.
  let micTestDone = null;
  function micTest() {
    if (!ws || ws.readyState !== 1) return Promise.resolve({ ok: false, error: 'no-voice' });
    if (micTestDone) return Promise.resolve({ ok: false, error: 'busy' });
    return new Promise((resolve) => {
      const timer = setTimeout(() => { micTestDone = null; resolve({ ok: false, error: 'timeout' }); }, 45_000);
      micTestDone = (msg) => { clearTimeout(timer); micTestDone = null; resolve(msg); };
      send({ type: 'mic_test' });
    });
  }

  function speakCfg() {
    return sidecarConfig(loadConfig(), { sleeping, wakeMuted });
  }

  function send(payload) {
    const kind = payload?.type;
    if (kind === 'speak' || kind === 'speak_start' || kind === 'speak_flush' || kind === 'stop_speak' || kind === 'greet') {
      const extra = `${payload.id != null ? ` id=${payload.id}` : ''}${payload.turn ? ` turn=${payload.turn}` : ''}${kind === 'speak' ? ` ${String(payload.text || '').length}c` : ''}`;
      if (!ws || ws.readyState !== 1) {
        logLines(logFile, `[capri] ws skip ${kind}${extra}`);
        return;
      }
      logLines(logFile, `[capri] ws ${kind}${extra}`);
    }
    if (!ws || ws.readyState !== 1) return;
    try { ws.send(JSON.stringify(payload)); } catch { /* sidecar gone */ }
  }

  function killChild() {
    if (!child) return;
    const proc = child;
    const pid = proc.pid;
    child = null;
    killProc(pid);
  }

  function disconnect() {
    if (ws) {
      try { ws.close(); } catch { /* ignore */ }
      ws = null;
    }
  }

  function connect() {
    if (stopped || connecting || (ws && (ws.readyState === 0 || ws.readyState === 1))) return;
    connecting = true;
    const sock = new WebSocket(`ws://127.0.0.1:${PORT}`);
    ws = sock;
    sock.addEventListener('open', () => {
      connecting = false;
      retries = 0;
      sock.send(JSON.stringify({ type: 'hello', token }));
    });
    sock.addEventListener('message', (ev) => {
      let msg;
      try { msg = JSON.parse(String(ev.data || '')); } catch { return; }
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'runtime_missing') {
        // the sidecar found the same thing from onnxruntime/ctranslate2: one message, not two
        logLines(logFile, `[capri] native runtime missing: ${msg.module || 'unknown'}`);
        vcMissing();
        return;
      }
      if (msg.type === 'mic_test') { micTestDone?.(msg); return; }
      emit(msg);
      if (msg.type === 'ready') {
        send({ type: 'config', ...speakCfg() });
        if (greetItems.length) send({ type: 'greet_prepare', items: greetItems });
        // only a fresh hello is worth saying: a sidecar that took 30 s to boot would talk over you
        if (pendingGreet && Date.now() - pendingGreet.at < 15000) {
          for (const payload of pendingGreet.messages) send(payload);
        }
        pendingGreet = null;
      }
    });
    sock.addEventListener('close', () => {
      connecting = false;
      if (ws === sock) ws = null;
      if (!stopped && child && retries < 40) {
        retries += 1;
        setTimeout(connect, 500);
      }
    });
    sock.addEventListener('error', () => {
      connecting = false;
    });
  }

  // `force` restarts the sidecar even when the mic is off in config: game mode unplugged it
  // entirely, and her voice (TTS) still has to come back when the game is over.
  // The sidecar died on its own (a native crash, 0xC0000374 heap corruption, took it down
  // mid-sentence once): whatever was playing or listening is over, so say so, and bring it back.
  function crashed(code) {
    emit({ type: 'talking_done', interrupted: true, crashed: true });
    emit({ type: 'stopped', crashed: true });
    const now = Date.now();
    crashes = crashes.filter((at) => now - at < CRASH_WINDOW_MS);
    crashes.push(now);
    if (crashes.length > MAX_CRASHES) {
      skip(`La voz se cayó ${crashes.length} veces seguidas (código ${code}). Escríbeme, o reiníciame para que vuelva a escuchar.`);
      return;
    }
    logLines(logFile, `[capri] voice sidecar restart in ${RESTART_MS / 1000}s (crash ${crashes.length}/${MAX_CRASHES})`);
    clearTimeout(restartTimer);
    restartTimer = setTimeout(() => {
      restartTimer = null;
      if (!stopped && !child) start({ force: forced });
    }, RESTART_MS);
  }

  function start({ force = false } = {}) {
    stopped = false;
    if (stopping) {
      stopping.then(() => {
        stopping = null;
        if (!stopped) start({ force });
      });
      return;
    }
    if (child) return;
    forced = force;
    const cfg = loadConfig();
    if (!force && cfg.voice && cfg.voice.enabled === false) {
      logLines(logFile, '[capri] voice sidecar off (voice.enabled=false)');
      return;
    }
    const dir = resolveVoiceDir(root, cfg);
    if (!dir) {
      voiceMissing('Voice sidecar is off: set voice.dir in %APPDATA%\\capri-desktop\\config.json to your voice folder (the one with setup.ps1). Chat still works.');
      return;
    }
    const py = resolvePython(dir);
    const script = path.join(dir, 'server.py');
    if (!py || !fs.existsSync(script)) {
      voiceMissing(`Voice sidecar is off: no venv in ${dir}. Run setup.ps1 there. Chat still works.`);
      return;
    }
    stopLeftoverVoice(dir);
    token = crypto.randomBytes(24).toString('hex');
    retries = 0;
    if (missingVc()) vcMissing();
    try {
      child = spawn(py, ['-u', script], {
        cwd: dir,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          PYTHONUNBUFFERED: '1',
          PYTHONUTF8: '1',
          CAPRI_VOICE_TOKEN: token,
          CAPRI_VOICE_PORT: String(PORT),
          CAPRI_DEV: process.argv.includes('--dev') ? '1' : '',
          PYTORCH_CUDA_ALLOC_CONF: process.env.PYTORCH_CUDA_ALLOC_CONF || 'expandable_segments:True',
          HF_HUB_DISABLE_SYMLINKS_WARNING: '1',
          // download and weight-loading bars would fill the log with a line per percent
          HF_HUB_DISABLE_PROGRESS_BARS: '1',
        },
      });
    } catch (err) {
      skip(`Voice sidecar failed to start: ${err.message}`);
      child = null;
      return;
    }
    logLines(logFile, `[capri] voice sidecar spawn dir=${dir}`);
    // Packaged Capri and `pnpm start` share requestSingleInstanceLock (same userData), but an
    // orphaned server.py or a second Electron with another userData can still share this voice
    // folder — OmniVoice uses models/.omnivoice.lock; warn if a fresh lock is already present.
    try {
      const omniLock = path.join(dir, 'models', '.omnivoice.lock');
      const age = Date.now() - fs.statSync(omniLock).mtimeMs;
      if (age >= 0 && age < 120_000) {
        logLines(
          logFile,
          `[capri] warning: OmniVoice lock present (${Math.round(age / 1000)}s old) in ${dir} — `
          + 'another Capri/sidecar may be loading the clone (dev build and installed app must not both run sidecars against the same voice folder)',
        );
      }
    } catch { /* no lock file */ }
    child.stdout.on('data', (buf) => {
      const line = String(buf);
      process.stdout.write(line);
      logLines(logFile, line);
      if (line.includes('CAPRI_VOICE_READY')) connect();
    });
    child.stderr.on('data', (buf) => {
      const line = String(buf);
      process.stderr.write(line);
      logLines(logFile, line);
    });
    const proc = child;
    proc.on('exit', (code) => {
      logLines(logFile, `[capri] voice sidecar exit ${code}`);
      console.log('[capri] voice sidecar exit', code);
      // killChild() lets go of it first: only a child still ours died on its own
      const unexpected = child === proc && !stopped;
      if (child === proc) child = null;
      disconnect();
      if (unexpected) crashed(code);
    });
    proc.on('error', (err) => {
      skip(`Voice sidecar error: ${err.message}`);
      if (child === proc) child = null;
    });
    setTimeout(connect, 800);
  }

  function stop() {
    stopped = true;
    clearTimeout(restartTimer);
    restartTimer = null;
    pendingGreet = null;
    disconnect();
    const proc = child;
    if (!proc) return Promise.resolve();
    stopping = new Promise((resolve) => {
      const done = () => resolve();
      proc.once?.('exit', done);
      setTimeout(done, 2000);
    });
    killChild();
    return stopping;
  }

  function setSleeping(on) {
    const next = Boolean(on);
    if (next === sleeping) return;
    sleeping = next;
    logLines(logFile, `[capri] voice sleeping=${sleeping}`);
    send({ type: 'config', ...speakCfg() });
  }

  function setWakeMuted(on) {
    const next = Boolean(on);
    if (next === wakeMuted) return;
    wakeMuted = next;
    logLines(logFile, `[capri] voice wakeMuted=${wakeMuted}`);
    send({ type: 'config', ...speakCfg() });
  }

  function applyConfig() {
    const cfg = loadConfig();
    if (cfg.voice && cfg.voice.enabled === false) {
      send({ type: 'config', ...speakCfg() });
      return;
    }
    if (!child) start();
    else send({ type: 'config', ...speakCfg() });
  }

  return {
    start,
    stop,
    applyConfig,
    setSleeping,
    setWakeMuted,
    wakeMuted: () => wakeMuted,
    prepareGreetings: (items) => {
      greetItems = (Array.isArray(items) ? items : [])
        .map((item) => ({ id: String(item?.id || ''), text: String(item?.text || '') }))
        .filter((item) => item.id && item.text);
      if (ws && ws.readyState === 1) send({ type: 'greet_prepare', items: greetItems });
    },
    greet: (greetId, text, id) => {
      if (!ws || ws.readyState !== 1) {
        // main already armed the reply; when the socket opens, replay the whole trio
        pendingGreet = {
          at: Date.now(),
          messages: [
            { type: 'speak_start', id },
            { type: 'greet', id, greetId, text },
            { type: 'speak_flush', id },
          ],
        };
        logLines(logFile, `[capri] greet queued id=${greetId}`);
        return;
      }
      send({ type: 'greet', id, greetId, text });
    },
    pttStart: () => {
      if (!child) {
        voiceMissing('ptt ignored: voice sidecar is off');
        return;
      }
      send({ type: 'ptt_start' });
    },
    pttStop: () => send({ type: 'ptt_stop' }),
    followUp: (seconds) => send({ type: 'follow_up', seconds }),
    micTest,
    push: send,
    speak: (text, id) => send({ type: 'speak', text, id }),
    speakFlush: (id) => send({ type: 'speak_flush', id }),
    stopSpeak: (id) => send({ type: 'stop_speak', id }),
    speakStart: (id) => send({ type: 'speak_start', id }),
    listDevices: () => send({ type: 'list_devices' }),
    devices: () => devices,
    connected: () => Boolean(ws && ws.readyState === 1),
    running: () => Boolean(child),
    resolveDir: () => resolveVoiceDir(root, loadConfig()),
  };
}

module.exports = { createVoice, resolveVoiceDir, checkVoiceDir, stopLeftoverVoice };
