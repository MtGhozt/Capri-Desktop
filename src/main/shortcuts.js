'use strict';

// Global shortcuts: show/hide, chat, push-to-talk, the menu-close combo and the emergency quit.
// main.js keeps only the values the tray and Ajustes read back.

const { globalShortcut } = require('electron');

const config = require('./config');
const state = require('./state');
const { logEvent, voiceLogPath } = require('./log');
const { normalizeAccelerator, acceleratorFromKey, sameCombo, shortcutConflict } = require('./hearing');
const { uiLabels, uiFill } = require('./ui-labels');
const { resolvedSpeechLang } = require('./speech-lang');

// Public escape hatch: always registered, no confirm (see README "Si Capri se traba").
const FORCE_QUIT_ACCEL = 'Ctrl+Alt+Shift+Q';

function createShortcuts(deps) {

  const {
    toggleVisible,
    toggleChat,
    doQuit,
    forceCloseMenu,
    rebuildTray,
    sendCommand,
    goodnight,
    followUp,
    getVoice,
    getLlm,
    getSpeakQueue,
    getVoiceListening,
    getVoiceMic,
    lang,
    loadConfig = () => config.load(),
    globalShortcut: globalShortcutImpl = globalShortcut,
  } = deps;
  const langNow = () => (typeof lang === 'function' ? lang() : lang) || resolvedSpeechLang();
  const sc = () => uiLabels(langNow()).shortcuts;

  let registeredShortcuts = [];
  let menuCloseCombo = ''; // the shortcut that closes her menu, as registered
  let talkCombo = '';
  const shortcutActive = { toggle: false, chat: false, talk: false };
  const shortcutCombo = { toggle: '', chat: '', talk: '' };

  // Ajustes › Atajos edits these; a combo another app already holds stays in config.json as is.
  function registerShortcuts() {
    for (const accel of registeredShortcuts) {
      try { globalShortcutImpl.unregister(accel); } catch { /* already gone */ }
    }
    registeredShortcuts = [];
    shortcutActive.toggle = false;
    shortcutActive.chat = false;
    shortcutActive.talk = false;
    shortcutCombo.toggle = '';
    shortcutCombo.chat = '';
    shortcutCombo.talk = '';
    const bind = (accel, run) => {
      const combo = String(accel || '').trim();
      if (!combo) return false;
      try {
        if (globalShortcutImpl.register(combo, run)) {
          registeredShortcuts.push(combo);
          return true;
        }
        console.error(`[capri] shortcut already taken: ${combo}`);
      } catch (err) {
        console.error(`[capri] bad shortcut "${combo}": ${err.message}`);
      }
      return false;
    };
    const s = loadConfig().shortcuts || {};
    if (bind(s.toggle, () => toggleVisible())) {
      shortcutActive.toggle = true;
      shortcutCombo.toggle = s.toggle;
    }
    if (bind(s.chat, () => toggleChat())) {
      shortcutActive.chat = true;
      shortcutCombo.chat = s.chat;
    }
    // Always on: emergency quit with no confirmation (README "Si Capri se traba").
    bind(FORCE_QUIT_ACCEL, () => doQuit());
    // Close her menu: the first of these that's free (another app may hold Ctrl+Alt+M)
    menuCloseCombo = '';
    for (const combo of [s.menuClose, 'Ctrl+Alt+Shift+M', 'Ctrl+Alt+F12']) {
      if (!combo || menuCloseCombo) continue;
      try {
        if (globalShortcutImpl.register(combo, () => forceCloseMenu('shortcut'))) {
          registeredShortcuts.push(combo);
          menuCloseCombo = combo;
        }
      } catch { /* a bad combo in config.json: the next one */ }
    }
    logEvent(voiceLogPath(), `[capri] close-menu shortcut: ${menuCloseCombo || 'none free'}`);
    talkCombo = '';
    const talk = talkHotkey(loadConfig());
    if (talk && registerShortcut('talk', talk)) {
      talkCombo = talk;
      shortcutActive.talk = true;
      shortcutCombo.talk = talk;
    }
    rebuildTray(); // the tray shows the combo that's really there
  }

  // Push to talk (OÍDO in her menu, hearing.talkHotkey): she listens right away, as if you had
  // said "hey Jarvis". DORMANT, she wakes up first.
  function talkHotkey(cfg) {
    return normalizeAccelerator(cfg.hearing?.talkHotkey) || normalizeAccelerator(cfg.shortcuts?.talk) || 'Ctrl+Alt+V';
  }

  function talkNow() {
    const voice = getVoice();
    const voiceMic = getVoiceMic();
    // Ctrl+Alt+V toggles: once more stops listening
    if (getVoiceListening()) {
      voice?.pttStop();
      return;
    }
    if (voiceMic.needed && !voiceMic.open) {
      // the mic could not open: say why instead of looking dead
      if (voiceMic.message) logEvent(voiceLogPath(), `[capri] mic unavailable: ${voiceMic.message}`);
      sendCommand('line', {
        badge: 'MIC',
        text: require('./speech-lang').say('No pude abrir el micrófono. Revisa el dispositivo en OÍDO.', "I couldn't open the microphone. Check the device under HEARING."),
      });
      return;
    }
    getLlm()?.cancel();
    getSpeakQueue()?.stop();
    goodnight.cancel();
    followUp.cancel();
    if (state.overlayFolded) sendCommand('wake');
    voice?.pttStart();
  }

  const shortcutRuns = {
    toggle: () => toggleVisible(),
    chat: () => toggleChat(),
    talk: () => talkNow(),
  };

  function registerShortcut(id, combo) {
    try {
      if (globalShortcutImpl.register(combo, shortcutRuns[id])) {
        registeredShortcuts.push(combo);
        return true;
      }
      console.error(`[capri] shortcut already taken: ${combo}`);
    } catch (err) {
      console.error(`[capri] bad shortcut "${combo}": ${err.message}`);
    }
    return false;
  }

  function unregisterShortcut(combo) {
    if (!combo) return;
    try { globalShortcutImpl.unregister(combo); } catch { /* already gone */ }
    registeredShortcuts = registeredShortcuts.filter((c) => c !== combo);
  }

  // A new combo from her menu: { key, code, ctrlKey, altKey, shiftKey, metaKey } or { accel }.
  // { ok, accel } or { ok: false, message } in Spanish for her menu.
  function setShortcut(id, value) {
    if (!['toggle', 'chat', 'talk'].includes(id)) {
      return { ok: false, message: sc().cannotChange };
    }
    const accel = value?.accel != null ? normalizeAccelerator(value.accel) : acceleratorFromKey(value || {});
    if (!accel) return { ok: false, message: sc().badCombo };
    const cfg = loadConfig();
    const s = sc();
    const combos = [
      ['toggle', cfg.shortcuts?.toggle, s.nToggle],
      ['chat', cfg.shortcuts?.chat, s.nChat],
      ['talk', talkHotkey(cfg), s.nTalk],
      ['clip', cfg.clips?.saveHotkey, s.clip],
      ['menu', menuCloseCombo, s.menu],
      ['force', FORCE_QUIT_ACCEL, s.force],
    ];
    const clash = shortcutConflict(accel, combos, id);
    if (clash) return { ok: false, message: uiFill(sc().clash, { accel, name: clash[2] }) };
    const old = id === 'talk' ? talkCombo : (shortcutActive[id] ? shortcutCombo[id] : '');
    if (old && sameCombo(old, accel)) return { ok: true, accel };
    unregisterShortcut(old);
    if (!registerShortcut(id, accel)) {
      if (old && registerShortcut(id, old)) {
        shortcutCombo[id] = old;
        shortcutActive[id] = true;
      } else {
        shortcutCombo[id] = '';
        shortcutActive[id] = false;
      }
      if (id === 'talk') talkCombo = old && shortcutActive.talk ? old : '';
      return { ok: false, message: uiFill(sc().taken, { accel }) };
    }
    shortcutCombo[id] = accel;
    shortcutActive[id] = true;
    if (id === 'talk') {
      talkCombo = accel;
      config.save({ hearing: { talkHotkey: accel } });
    } else {
      config.save({ shortcuts: { [id]: accel } });
    }
    rebuildTray();
    return { ok: true, accel };
  }

  return {
    shortcutActive,
    registerShortcuts,
    setShortcut,
    talkHotkey,
    talkNow,
    getTalkCombo: () => talkCombo,
    getMenuCloseCombo: () => menuCloseCombo,
  };
}

module.exports = { createShortcuts };
