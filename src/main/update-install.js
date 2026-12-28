'use strict';

// One-click update: download + SHA-256 check (updates.js), then run the verified installer and quit.
// `state` is what Ajustes › Acerca de shows (polled through menu-state / 'update-status').

const fs = require('node:fs');
const path = require('node:path');
const { spawn: nodeSpawn } = require('node:child_process');
const { downloadAndVerifyUpdate } = require('./updates');
const { resolvedSpeechLang } = require('./speech-lang');
const { uiLabels, uiFill } = require('./ui-labels');

const state = {
  available: null,
  busy: false,
  phase: 'idle',
  percent: 0,
  text: '',
  failed: false,
  checked: false,
};

function setAvailable(update) {
  state.available = update || null;
  if (!state.busy) {
    state.phase = 'idle';
    state.percent = 0;
    state.failed = false;
    state.text = '';
  }
  if (update) state.checked = true;
}

function setCheckResult({ available, phase = 'idle', text = '', failed = false, checked = true } = {}) {
  if (state.busy) return;
  if (available !== undefined) state.available = available || null;
  state.phase = phase;
  state.text = text;
  state.failed = failed;
  state.checked = Boolean(checked);
}

function status() {
  const a = state.available;
  return {
    available: a ? { version: a.version, url: a.url, body: a.body || '' } : null,
    busy: state.busy,
    phase: state.phase,
    percent: state.percent,
    text: state.text,
    failed: state.failed,
    checked: state.checked,
  };
}

function cleanupUpdateTemp({ app, dir, fsImpl = fs } = {}) {
  let removed = 0;
  let skipped = 0;
  try {
    const target = dir || path.join((app || require('electron').app).getPath('temp'), 'capri-update');
    const entries = fsImpl.readdirSync(target);
    for (const name of entries) {
      try {
        fsImpl.rmSync(path.join(target, name), { recursive: true, force: true });
        removed++;
      } catch {
        skipped++;
      }
    }
    try { fsImpl.rmdirSync(target); } catch {}
  } catch {
    // Missing or inaccessible temp directory: never block boot.
  }
  return { removed, skipped };
}

async function installUpdate({
  app = require('electron').app, spawn = nodeSpawn, notify = () => {}, download = downloadAndVerifyUpdate, destDir,
} = {}) {
  const update = state.available;
  const L = uiLabels(resolvedSpeechLang()).update;
  if (state.busy) return { ok: false, message: state.text };
  if (!update) return { ok: false, message: L.nonePending };
  const say = (text, failed = false) => { state.text = text; state.failed = failed; notify(text); };
  state.busy = true;
  state.phase = 'downloading';
  state.percent = 0;
  state.failed = false;
  let lastStep = -1;
  let verifyingNotified = false;
  try {
    say(L.download0);
    const exe = await download({
      installerUrl: update.installerUrl,
      sumsUrl: update.sumsUrl,
      filename: update.filename,
      destDir: destDir || path.join(app.getPath('temp'), 'capri-update'),
      onProgress: ({ percent, phase } = {}) => {
        const p = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
        state.percent = p;
        if (phase === 'verifying' || p >= 100) {
          state.phase = 'verifying';
          state.percent = 100;
          state.text = L.verifying;
          if (!verifyingNotified) {
            verifyingNotified = true;
            notify(L.verifying);
          }
          return;
        }
        state.phase = 'downloading';
        state.text = uiFill(L.downloading, { percent: p });
        const step = Math.floor(p / 10);
        if (step !== lastStep) {
          lastStep = step;
          notify(state.text);
        }
      },
    });
    state.phase = 'installing';
    state.percent = 100;
    say(L.openingInstaller);
    // Assisted NSIS opens a wizard unless /S; --force-run relaunches Capri after silent install.
    const child = spawn(exe, ['/S', '--force-run'], { detached: true, stdio: 'ignore' });
    child.once?.('error', (err) => {
      state.busy = false;
      state.phase = 'error';
      say(uiFill(L.openFail, { detail: err.message }), true);
    });
    child.unref();
    app.quit();
    return { ok: true, message: state.text };
  } catch (err) {
    state.busy = false;
    state.phase = 'error';
    const msg = uiFill(L.fail, { detail: String(err?.message || err) });
    say(msg, true);
    return { ok: false, message: msg };
  }
}

module.exports = { setAvailable, setCheckResult, status, installUpdate, cleanupUpdateTemp };
