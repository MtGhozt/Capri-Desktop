'use strict';

// Ajustes › AUDIO helpers that lived in main.js: pick/install the voice folder, custom ref wav/txt,
// and the shared "is voice reply on / why is she quiet" status. The sidecar client stays in voice.js.

const path = require('node:path');
const fs = require('node:fs');
const { app, dialog } = require('electron');

const config = require('./config');
const { resolveLang, systemLanguages } = require('./lang');
const state = require('./state');
const { reviveMigratedTts } = require('./config');
const { checkVoiceDir, resolveVoiceDir } = require('./voice');
const { PYTHON_URL } = require('./voice-install');
const { uiLabels, uiFill } = require('./ui-labels');
const { saveCustomRef, transcriptFor } = require('./voice-ref');
const { voiceStatus: ttsStatus } = require('./voice-config');

function createVoiceWiring(deps) {
  const {
    root,
    updateConfig,
    getOverlay,
    getSettingsWindow,
    getVoice,
    getVoiceInstall,
  } = deps;

  const uiLang = () => resolveLang(config.load().lang, systemLanguages(app));
  const voiceLabels = () => uiLabels(uiLang()).voice;

  function resolveVoiceModelsRoot(cfg = config.load()) {
    const raw = cfg?.voice?.dir;
    if (raw != null && String(raw).trim()) return path.resolve(String(raw).trim());
    return path.join(root, 'voice');
  }

  // Ajustes › AUDIO: her voice folder chosen with a dialog instead of hand-editing config.json.
  // A folder that cannot run (no server.py / no .venv) is refused and the config is left alone.
  async function pickVoiceDir() {
    const v = voiceLabels();
    const res = await dialog.showOpenDialog(getOverlay(), {
      title: v.folderTitle,
      properties: ['openDirectory'],
    });
    const chosen = !res.canceled && res.filePaths?.[0];
    if (!chosen) return { ok: false, message: '' };
    const check = checkVoiceDir(chosen);
    if (!check.ok) return check;
    await getVoice()?.stop(); // applyConfig below brings it back up on the new folder
    updateConfig({ voice: { dir: check.dir, ...reviveMigratedTts(config.load().voice) } });
    const says = String(config.load().voice?.replyMode || 'blips') === 'voice' ? '' : v.chooseVoiceHint;
    return { ok: true, message: uiFill(v.voiceIn, { name: path.basename(check.dir), says }) };
  }

  // Ajustes › AUDIO › Instalar voz: sources → %LOCALAPPDATA%\capri-desktop\voice, then setup.ps1.
  async function runVoiceInstall(value = {}) {
    const v = uiLabels(uiLang());
    const voiceInstall = getVoiceInstall();
    if (!voiceInstall) return { ok: false, message: v.voice.installerNotReady };
    const result = await voiceInstall.start({
      omniVoice: value?.omniVoice == null ? undefined : Boolean(value.omniVoice),
    });
    if (!result.ok) {
      return {
        ok: false,
        needPython: Boolean(result.needPython),
        message: result.error || v.voice.installFail,
        pythonUrl: PYTHON_URL,
      };
    }
    const dir = result.dir || voiceInstall.dir();
    const check = checkVoiceDir(dir);
    if (!check.ok) return { ok: false, message: check.message || v.voice.voiceUnusable };
    await getVoice()?.stop();
    state.ttsLoading = true;
    state.lastTts = { engine: 'omnivoice', state: 'loading' };
    updateConfig({
      voice: {
        dir: check.dir,
        noticeShown: true,
        ...(result.omniVoice ? { tts: 'auto' } : {}),
      },
    });
    getVoice()?.start({ force: true });
    return {
      ok: true,
      needVc: Boolean(result.needVc),
      message: result.needVc ? v.vcMessage : v.voiceInstalled,
      dir: check.dir,
    };
  }

  // Ajustes › AUDIO › Usar mi propia voz: pick a short .wav (transcript typed in the panel).
  async function pickVoiceRefWav() {
    const v = voiceLabels();
    const settingsWindow = getSettingsWindow();
    const overlay = getOverlay();
    const parent = (settingsWindow && !settingsWindow.isDestroyed()) ? settingsWindow : overlay;
    const res = await dialog.showOpenDialog(parent, {
      title: v.refPickTitle,
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: v.refAudioFilter, extensions: ['wav', 'txt'] }],
    });
    const files = !res.canceled ? (res.filePaths || []) : [];
    const file = files.find((item) => /\.wav$/i.test(item)) || files.find((item) => /\.txt$/i.test(item));
    if (!file) return { ok: false, message: '' };
    if (/\.txt$/i.test(file)) {
      const wav = file.replace(/\.txt$/i, '.wav');
      if (!fs.existsSync(wav)) return { ok: false, message: v.refMissingWav };
      return { ok: true, path: wav, transcriptPath: file, transcript: transcriptFor(wav, file) };
    }
    const selectedTxt = files.find((item) => /\.txt$/i.test(item)
      && path.basename(item, path.extname(item)).toLowerCase() === path.basename(file, path.extname(file)).toLowerCase());
    const sidecar = file.replace(/\.wav$/i, '.txt');
    const transcriptPath = selectedTxt || (fs.existsSync(sidecar) ? sidecar : '');
    return { ok: true, path: file, transcriptPath, transcript: transcriptFor(file, transcriptPath) };
  }

  // Ajustes › AUDIO › Cargar .txt: only the transcript, never the audio.
  async function pickVoiceRefText() {
    const v = voiceLabels();
    const settingsWindow = getSettingsWindow();
    const overlay = getOverlay();
    const parent = (settingsWindow && !settingsWindow.isDestroyed()) ? settingsWindow : overlay;
    const res = await dialog.showOpenDialog(parent, {
      title: v.refTextTitle,
      properties: ['openFile'],
      filters: [{ name: v.refTextFilter, extensions: ['txt'] }],
    });
    const file = !res.canceled && res.filePaths?.[0];
    if (!file) return { ok: false, message: '' };
    return { ok: true, transcript: transcriptFor('', file) };
  }

  async function saveVoiceRef(value = {}) {
    const cfg = config.load();
    const dir = resolveVoiceDir(root, cfg) || getVoiceInstall()?.dir?.();
    const saved = saveCustomRef({
      voiceDir: dir,
      wavPath: value?.path || value?.wav,
      transcript: value?.transcript ?? value?.text,
      transcriptPath: value?.transcriptPath,
      lang: uiLang(),
    });
    if (!saved.ok) return saved;
    await getVoice()?.stop();
    state.ttsLoading = true;
    state.lastTts = { engine: 'omnivoice', state: 'loading' };
    updateConfig({
      voice: {
        ttsRef: saved.ttsRef,
        ttsSourceName: saved.sourceName,
        ...reviveMigratedTts(cfg.voice),
        ...(String(cfg.voice?.tts || 'off').toLowerCase() === 'off' ? { tts: 'auto' } : {}),
      },
    });
    getVoice()?.start({ force: true });
    return {
      ok: true,
      message: saved.message || voiceLabels().savedReady,
      ttsRef: saved.ttsRef,
      sourceName: saved.sourceName,
    };
  }

  function clearVoiceRef() {
    getVoice()?.stop();
    updateConfig({ voice: { ttsRef: null } });
    getVoice()?.start({ force: true });
    return { ok: true, message: voiceLabels().defaultMessage };
  }

  // Whether a spoken line is wanted. Loading TTS does not gate it: the sidecar holds the reply
  // until the clone is up, so a reply is never dropped into silence nor spoken by Kokoro.
  function voiceReplyOn() {
    const cfg = config.load();
    if (cfg.muted) return false;
    if (String(cfg.voice?.replyMode || 'blips').toLowerCase() !== 'voice') return false;
    const kind = String(cfg.voice?.tts || 'off').toLowerCase();
    return kind !== 'off' && kind !== 'none' && kind !== 'false';
  }

  // Ajustes › AUDIO: the shared helper (voice-config.js) with what only main knows.
  function voiceStatus(cfg) {
    const lang = cfg?.lang === 'en' ? 'en' : 'es';
    return ttsStatus(cfg, {
      running: getVoice()?.running?.(),
      tts: state.lastTts,
      sleeping: state.overlayFolded,
      lang,
    });
  }

  return {
    resolveVoiceModelsRoot,
    pickVoiceDir,
    runVoiceInstall,
    pickVoiceRefWav,
    pickVoiceRefText,
    saveVoiceRef,
    clearVoiceRef,
    voiceReplyOn,
    voiceStatus,
  };
}

module.exports = { createVoiceWiring };
