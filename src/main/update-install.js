'use strict';

// One-click update: download + SHA-256 check (updates.js), then run the verified installer and quit.
// `state` is what Ajustes › Acerca de shows (polled through menu-state / 'update-status').

const path = require('node:path');
const { spawn: nodeSpawn } = require('node:child_process');
const { downloadAndVerifyUpdate } = require('./updates');
const config = require('./config');
const { uiLabels, uiFill } = require('./ui-labels');

const state = { available: null, busy: false, text: '', failed: false };

function setAvailable(update) {
  state.available = update || null;
}

function status() {
  const a = state.available;
  return {
    available: a ? { version: a.version, url: a.url } : null,
    busy: state.busy,
    text: state.text,
    failed: state.failed,
  };
}

async function installUpdate({
  app = require('electron').app, spawn = nodeSpawn, notify = () => {}, download = downloadAndVerifyUpdate, destDir,
} = {}) {
  const update = state.available;
  let speech = 'es';
  try { speech = config.load().lang === 'en' ? 'en' : 'es'; } catch { /* tests stub app without Electron */ }
  const L = uiLabels(speech).update;
  if (state.busy) return { ok: false, message: state.text };
  if (!update) return { ok: false, message: L.nonePending };
  const say = (text, failed = false) => { state.text = text; state.failed = failed; notify(text); };
  state.busy = true;
  let lastStep = -1;
  try {
    say(L.download0);
    const exe = await download({
      installerUrl: update.installerUrl,
      sumsUrl: update.sumsUrl,
      filename: update.filename,
      destDir: destDir || path.join(app.getPath('temp'), 'capri-update'),
      onProgress: ({ percent }) => {
        const step = Math.floor(percent / 10);
        if (step === lastStep) return;
        lastStep = step;
        say(percent >= 100 ? L.verifying : uiFill(L.downloading, { percent }));
      },
    });
    say(L.openingInstaller);
    // Assisted NSIS opens a wizard unless /S; in-app updates stay silent.
    const child = spawn(exe, ['/S'], { detached: true, stdio: 'ignore' });
    child.once?.('error', (err) => {
      state.busy = false;
      say(uiFill(L.openFail, { detail: err.message }), true);
    });
    child.unref();
    app.quit();
    return { ok: true, message: state.text };
  } catch (err) {
    state.busy = false;
    const msg = uiFill(L.fail, { detail: String(err?.message || err) });
    say(msg, true);
    return { ok: false, message: msg };
  }
}

module.exports = { setAvailable, status, installUpdate };
