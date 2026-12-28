'use strict';

// Optional bubbles after boot: a new Capri release on GitHub, and a hardware profile suggestion.
// Pending answers live here so main.js only wires sendCommand / updateConfig.

const { app, shell, powerMonitor } = require('electron');

const config = require('./config');
const { resolveLang, systemLanguages } = require('./lang');
const { uiLabels, uiFill } = require('./ui-labels');
const { checkForUpdate } = require('./updates');
const { setAvailable, setCheckResult, installUpdate } = require('./update-install');
const { createHealthBreaks } = require('./health-breaks');
const {
  recommendProfile, detectHardware, hardwareFingerprint, shouldOfferBubble,
  applyPatch, bubbleLine, matchesConfig,
} = require('./recommend-profile');

function createOffers(deps) {
  const {
    updateConfig,
    sendCommand,
    appLog,
    gameQuietActive,
    isGameActive = () => false,
  } = deps;

  let pendingUpdate = null;
  let pendingProfile = null;

  function speechLang() {
    return resolveLang(config.load().lang, systemLanguages(app));
  }

  const healthBreaks = createHealthBreaks({
    sendCommand,
    getIdleTime: () => {
      try { return powerMonitor.getSystemIdleTime(); } catch { return 0; }
    },
    enabled: () => config.load().behavior?.healthBreaks !== false,
    visible: () => config.load().visible !== false,
    gameActive: () => Boolean(isGameActive()),
    lang: () => speechLang(),
  });

  function askUpdate(update, text) {
    pendingUpdate = update;
    sendCommand('update-ask', { text, version: update.version, url: update.url });
  }

  async function runUpdateCheck({ force = false } = {}) {
    const cfg = config.load();
    const now = Date.now();
    const result = await checkForUpdate({
      localVersion: app.getVersion(),
      skippedVersion: force ? '' : cfg.updates?.skippedVersion,
      enabled: force ? true : cfg.updates?.enabled !== false,
      lastCheck: force ? 0 : cfg.updates?.lastCheck,
      now,
    });
    if (result.checked) updateConfig({ updates: { lastCheck: now } });
    if (result.error) {
      appLog(`updates check failed: ${result.error}`);
      const L = uiLabels(speechLang()).offers;
      if (force) setCheckResult({ phase: 'error', failed: true, text: L.githubFail, checked: true });
      return force ? { ok: false, message: L.githubFail } : { ok: true };
    }
    if (!result.update) {
      if (result.checked) setCheckResult({ available: null, phase: 'idle', failed: false, text: '', checked: true });
      const L = uiLabels(speechLang()).offers;
      return force ? { ok: true, message: L.upToDate } : { ok: true };
    }
    pendingUpdate = result.update;
    setAvailable(result.update);
    const L = uiLabels(speechLang()).offers;
    askUpdate(result.update, uiFill(L.updateAsk, { version: result.update.version }));
    return { ok: true, update: result.update };
  }

  async function answerUpdatePrompt(value) {
    const update = pendingUpdate;
    pendingUpdate = null;
    const answer = String(value || '');
    if (answer === 'yes' && update?.installerUrl) {
      const res = await installUpdate({ notify: (text) => sendCommand('line', { badge: 'UPDATE', text, hold: 6000 }) });
      if (!res.ok) askUpdate(update, res.message); // buttons again: retry or open the release page
      return res;
    }
    if ((answer === 'yes' || answer === 'page') && update?.url) {
      shell.openExternal(update.url);
      return { ok: true };
    }
    if (answer === 'skip' && update?.version) {
      updateConfig({ updates: { skippedVersion: update.version } });
      return { ok: true };
    }
    return { ok: true }; // later
  }

  function maybeOfferProfile({ force = false } = {}) {
    if (gameQuietActive()) return { ok: true, skipped: 'game' };
    const cfg = config.load();
    const hw = detectHardware();
    if (!hw) return { ok: true, skipped: 'detect' };
    const rec = recommendProfile(hw);
    if (force && matchesConfig(cfg, rec)) {
      sendCommand('line', { badge: 'PERFIL', text: uiLabels(speechLang()).offers.profileMatch });
      return { ok: true, skipped: 'match' };
    }
    if (!shouldOfferBubble({
      cfg,
      rec,
      hw,
      force,
      firstRun: !cfg.welcomed,
      gameQuiet: gameQuietActive(),
    })) {
      return { ok: true, skipped: 'no-offer' };
    }
    pendingProfile = { rec, hw };
    sendCommand('profile-ask', { text: bubbleLine(rec, speechLang()) });
    return { ok: true, offered: true };
  }

  function answerProfilePrompt(value) {
    const pending = pendingProfile;
    pendingProfile = null;
    if (!pending?.rec || !pending?.hw) return { ok: true };
    const answer = String(value || '');
    if (answer === 'apply') {
      updateConfig(applyPatch(pending.rec));
      return { ok: true, applied: true };
    }
    if (answer === 'dismiss') {
      updateConfig({ profile: { dismissedHw: hardwareFingerprint(pending.hw) } });
      return { ok: true, dismissed: true };
    }
    return { ok: true };
  }

  return {
    runUpdateCheck,
    answerUpdatePrompt,
    maybeOfferProfile,
    answerProfilePrompt,
    startHealthBreaks: () => healthBreaks.start(),
    stopHealthBreaks: () => healthBreaks.stop(),
    answerHealthBreak: (value) => healthBreaks.answer(value),
  };
}

module.exports = { createOffers };
