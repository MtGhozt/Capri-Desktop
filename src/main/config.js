'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app } = require('electron');
const { PROVIDERS } = require('./chat-providers');
const { normalizeSkills } = require('./skills');

const DEFAULTS = {
  scale: 0.6,        // sprite scale, 0.6 ≈ 250px tall
  userName: '',      // what she calls you; '' = no name yet (asks on first run, "llamame Mati")
  lastSeenVersion: '', // version whose "what's new" lines were already shown; '' = fresh install
  muted: false,
  volume: 0.7,
  lang: 'auto',      // 'auto' | 'es' | 'en'. auto: Spanish on a Spanish system, English otherwise
  timeZone: '',      // '' = automatic (this PC's zone); an IANA name such as 'Europe/Madrid' overrides it
  timeFormat: '24h', // '24h' | '12h' — reminder / spoken clocks in Ajustes › Comportamiento
  weatherPlace: '',  // optional "City, Country" for Open-Meteo + Nager.Date holidays; '' = off
  displayId: null,   // null = primary display
  wander: true,      // random teleports when idle
  possess: true,     // now and then she dives into the window she sits on and takes it over
  rest: 'taskbar',   // where she rests: 'taskbar' (standing on its top edge, riding it up and down) or 'corner'
  visible: true,
  welcomed: false,   // she has introduced herself (her welcome panel)
  linked: false,     // a Claude Code event has reached her at least once
  render: 'auto',    // her window: 'auto', 'gl' (OpenGL) or 'software' (no graphics card), for black screens
  llm: {
    provider: 'local',       // 'local' (LM Studio) or a cloud one: see chat-providers.js
    brains: ['gemini', 'local'], // ordered active fallback brains; cloud first, LM Studio last
    model: 'google/gemma-4-e2b', // the model of the provider in use
    localModel: 'google/gemma-4-e2b', // LM Studio's, kept apart so going to the cloud and back doesn't lose it
    models: {},
    agentPreferred: 'claude', // when provider is agent-auto and nothing is open
    shareScreen: false,      // on-demand screen look (image) when she is asked to look
    autoLook: false,         // optional: look every ≥10 min while the user is active
    screenConsent: false,    // first-enable notice for shareScreen already shown
    shareMemory: false,      // send her memory of the conversation (cloud only): off by default
    baseUrl: 'http://localhost:1235/v1',
    autoStart: true,
    lmsPath: null,           // null → %USERPROFILE%\.lmstudio\bin\lms.exe
    contextLength: 8192,
    gpu: 'max',
    bootTimeoutMs: 120000,
    idleUnloadMin: 30,       // LM Studio: release the model Capri loaded after this idle time (0 = never)
  },
  updates: {
    enabled: true,           // check GitHub Releases on boot (at most once / 24 h)
    lastCheck: 0,
    skippedVersion: '',
  },
  profile: {
    dismissedHw: '',         // hardware fingerprint after "Ahora no" on the auto profile bubble
  },
  guide: {
    welcome: false,          // Claude Code "plug me in" onboarding
    setupHint: false,        // first-run: opened Cerebro because nothing could answer yet
    extras: false,           // first-run Extras step (screen share / desktop shortcut) already shown
  },
  idle: {
    dormantAfterMs: 5 * 60 * 1000, // 0 = never fold into the DORMANT widget
    widget: { x: null, y: null },
  },
  fx: {
    glitch: true,
    apps: true,            // her zap / spark when she closes / opens an app (Paso 4E)
    scanlines: true,       // scanlines + RGB split on the message box
  },
  ui: {
    theme: 'cyberpunk',    // overlay menu palette: 'cyberpunk' | 'capri'
    logLines: 4,           // colour log under the message, last N kept
  },
  position: {
    locked: false,         // menu: NORMAL / FIJO; when locked she stays at x,y
    x: null,
    y: null,
    edge: false,           // locked while standing on the bottom edge: she still rides the taskbar
    homeX: null,           // where she rests on the taskbar, a fraction of the screen width (where you last dropped her)
  },
  chatWindow: null,    // { x, y, width, height, displayId } last side-chat bounds; null until placed
  shortcuts: {
    toggle: 'Ctrl+Alt+C',  // put her away / bring her back
    chat: 'Ctrl+Alt+T',    // open the chat bubble
    talk: 'Ctrl+Alt+V',    // push to talk
    menuClose: 'Ctrl+Alt+M', // her menu closed whatever state it's in, the clicks given back
  },
  clips: {
    saveHotkey: 'Alt+F10', // NVIDIA Instant Replay
    folder: null,          // null → NVIDIA's Videos\NVIDIA if it exists, otherwise Videos
  },
  gaming: {
    mode: 'quiet',           // 'quiet' (No molestar) | 'comment' (voice lines) | 'off' (manual off)
    lastMode: 'quiet',       // quiet|comment remembered when manual No molestar turns off
    commentWarned: false,    // first-time anti-cheat notice for comment mode already shown
    apps: [],                // allow/ignore list: "Game.exe" or { match, ignore: true } / "!Game.exe"
    gamepadPtt: [6, 7],      // Gamepad API button indexes held together = push-to-talk (LB+RB)
  },
  greeting: {
    last: null,              // id of the hello from last boot, never repeated
  },
  comments: {
    enabled: true,           // her own lines: every so often, and when the context changes
    minMinutes: 20,          // shortest wait between two lines
    maxMinutes: 40,          // longest wait between two lines
  },
  appRules: [],              // per-app show/hide/sleep rules (app-presence.js)
  skills: normalizeSkills(), // per-skill switches (skills.js): all on until you turn one off
  behavior: {
    greetings: true,
    unlockGreeting: true,
    caresses: true,
    musicDance: true,
    healthBreaks: true,      // suggest a stand / stretch / water break after 2 h active
  },
  hearing: {
    fixes: [],               // what she hears wrong, read as what you meant: [{ heard, meant }] (see fixes.js)
    followUpSec: 8,          // her answer ends with a question: listen this long without the wake word (0 = off)
    talkHotkey: null,        // push to talk from her menu; null → shortcuts.talk (Ctrl+Alt+V)
  },
  music: {
    player: 'namida', // 'namida' | 'spotify' | 'youtube' | 'none'
    herSong: "I'm in love with myself", // "pon tu canción" / "play your song"
    spotify: { clientId: '' },
  },
  apps: {
    list: [],                // what "abre X" / "cierra X" reach (see apps-config.js); edited in her menu, APPS
    seeded: 0,               // how far her first-run seeding got (SEED_VERSION in apps-config.js)
  },
  voice: {
    enabled: true,
    dir: null,               // null → repo voice/ in dev; set an absolute path for the installed exe
    wakeWord: true,
    wakeMode: 'both',        // 'both' | 'oww' | 'whisper': openWakeWord, spoken "capri", or both
    wakeThreshold: 0.2,
    wakeSensitivity: 'normal', // 'low' | 'normal' | 'high': the preset that set the three wake knobs
    pauseBeforeCut: 'normal', // 'short' | 'normal' | 'long': silence that ends a command (0.8 / 1.4 / 2.2 s)
    wakeModel: 'hey_capri',  // voice/models/hey_capri.onnx if it exists; otherwise hey_jarvis (see docs/wake-word.md)
    sttModel: 'auto',
    language: 'es',
    inputDevice: null,
    debugSave: false,
    tts: 'off',              // public default: no spoken TTS (code path kept; enable locally if you have voice/)
    ttsRef: null,            // optional local clone path; null → OmniVoice voice-design (ttsDesign). Never ship wavs.
    ttsDesign: 'voz femenina joven, juguetona, español latino, clara',
    ttsMoods: {              // [burla]/[emocion]/[aburrida]/[seria] → ref wav (+ .txt); missing → ttsRef / design
      burla: 'ref/capri_mood_burla.wav',
      emocion: 'ref/capri_mood_emocion.wav',
      aburrida: 'ref/capri_mood_aburrida.wav',
      seria: 'ref/capri_mood_seria.wav',
    },
    ttsSpeed: 1.0,
    ttsSteps: 16,            // OmniVoice diffusion steps (8–32) when TTS is enabled locally
    replyMode: 'blips',      // 'voice' | 'blips' | 'silent' — public default: typing beeps only
    ttsIdleUnloadMin: 10,    // DORMANT this long → release OmniVoice (0 = never)
    sttIdleUnloadMin: 10,    // mic muted this long → release Whisper (0 = never)
    noticeShown: false,      // "voice not installed" said once, never on every boot
  },
};

let cache = null;
// Whether config.json already existed before load() wrote this boot's migrations.
// '' (no lastSeenVersion) + an existing file means an upgrade from a version before that field.
let existedAtFirstLoad = null;

// Pre-4L defaults written into many configs even when the user never opened the voice menu.
// Migrate that baked-in pair to blips/off once. Leave alone if they pointed at a clone
// (ttsRef / voice.dir) or already picked another reply mode.
function migratePublicReply(voice) {
  const v = { ...(voice || {}) };
  if (v.publicReplyMigrated) return { voice: v, changed: false };
  const mode = String(v.replyMode ?? 'voice').toLowerCase();
  const tts = String(v.tts ?? 'auto').toLowerCase();
  const hasClone = Boolean(v.ttsRef)
    || (typeof v.dir === 'string' && v.dir.trim().length > 0);
  const looksLikeOldDefault = mode === 'voice'
    && (tts === 'auto' || tts === 'on' || tts === 'true')
    && !hasClone;
  if (looksLikeOldDefault) {
    v.replyMode = 'blips';
    v.tts = 'off';
  }
  v.publicReplyMigrated = true;
  return { voice: v, changed: true };
}

// A working voice folder (or picking VOZ) turns her real voice back on after that migration.
// A tts someone turned off by hand looks exactly the same, and the folder wins.
function reviveMigratedTts(voice) {
  const v = voice || {};
  const tts = String(v.tts ?? 'off').toLowerCase();
  if (tts !== 'off' || !v.publicReplyMigrated) return {};
  return { tts: 'auto' };
}

function migrateBrainOrder(llm) {
  const value = { ...(llm || {}) };
  if (value.brainOrderMigrated) return { llm: value, changed: false };
  const brains = Array.isArray(value.brains) ? [...value.brains] : ['gemini', 'local'];
  const local = brains.indexOf('local');
  if (local >= 0) {
    value.brains = ['gemini', ...brains.filter((id) => id !== 'gemini' && id !== 'local'), 'local'];
  } else {
    value.brains = brains;
  }
  value.brainOrderMigrated = true;
  return { llm: value, changed: true };
}

// 5456229 saved 'gemini-flash-latest', which can resolve to a paid/limited model so free keys fail.
// Only that exact value moves back; a model chosen by hand is left alone.
function migrateGeminiModel(llm) {
  const value = { ...(llm || {}) };
  let changed = false;
  if (value.models?.gemini === 'gemini-flash-latest') {
    value.models = { ...value.models, gemini: 'gemini-flash-lite-latest' };
    changed = true;
  }
  if (value.provider === 'gemini' && value.model === 'gemini-flash-latest') {
    value.model = 'gemini-flash-lite-latest';
    changed = true;
  }
  return { llm: value, changed };
}

// The local model used to live in llm.model alone; the provider migration copied whatever model
// was current into the local slots, and a cloud name means nothing to LM Studio. Put it back.
function migrateLocalModel(llm) {
  const value = { ...(llm || {}) };
  let changed = false;
  const cloud = (name) => Object.values(PROVIDERS).some((p) => !p.local && p.model === name);
  if (!value.localModel) {
    value.localModel = value.model;
    changed = true;
  }
  if (cloud(value.localModel)) {
    value.localModel = DEFAULTS.llm.localModel;
    changed = true;
  }
  if (cloud(value.models?.local)) {
    value.models = { ...value.models, local: DEFAULTS.llm.localModel };
    changed = true;
  }
  return { llm: value, changed };
}

function file() {
  return path.join(app.getPath('userData'), 'config.json');
}

// What config.json says right now (null if missing or unreadable). Text editors on Windows like to
// add a BOM, and a BOM used to make the whole file "invalid" and reset every setting.
function readSaved() {
  try {
    return JSON.parse(fs.readFileSync(file(), 'utf8').replace(/^\uFEFF/, ''));
  } catch (err) {
    if (err?.code !== 'ENOENT') {
      // Unreadable file: keep a copy before our defaults take its place on the next save.
      try { fs.copyFileSync(file(), `${file()}.bak`); } catch { /* nothing to keep */ }
      console.error('[capri] config.json could not be read; kept a copy as config.json.bak');
    }
    return null;
  }
}

// Disk beats the copy we keep in memory for every field a save does not touch: an edit made outside
// Capri (voice.dir by hand, a newer install) must never be wiped by our stale copy. Arrays are values.
function mergeSaved(current, saved) {
  if (!saved || typeof saved !== 'object') return current;
  const out = { ...current };
  for (const [key, value] of Object.entries(saved)) {
    const base = current[key];
    out[key] = value && typeof value === 'object' && !Array.isArray(value)
      && base && typeof base === 'object' && !Array.isArray(base)
      ? mergeSaved(base, value)
      : value;
  }
  return out;
}

function persist() {
  if (!cache) return;
  try {
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    fs.writeFileSync(file(), JSON.stringify(cache, null, 2));
  } catch (err) {
    console.error('[capri] could not save config:', err.message);
  }
}

function load() {
  if (cache) return cache;
  existedAtFirstLoad = fs.existsSync(file());
  const saved = readSaved() || {};
  cache = {
    ...DEFAULTS,
    ...saved,
    llm: { ...DEFAULTS.llm, ...(saved.llm || {}) },
    updates: { ...DEFAULTS.updates, ...(saved.updates || {}) },
    profile: { ...DEFAULTS.profile, ...(saved.profile || {}) },
    guide: { ...DEFAULTS.guide, ...(saved.guide || {}) },
    idle: {
      ...DEFAULTS.idle,
      ...(saved.idle || {}),
      widget: { ...DEFAULTS.idle.widget, ...((saved.idle && saved.idle.widget) || {}) },
    },
    fx: { ...DEFAULTS.fx, ...(saved.fx || {}) },
    ui: { ...DEFAULTS.ui, ...(saved.ui || {}) },
    gaming: { ...DEFAULTS.gaming, ...(saved.gaming || {}) },
    greeting: { ...DEFAULTS.greeting, ...(saved.greeting || {}) },
    comments: { ...DEFAULTS.comments, ...(saved.comments || {}) },
    appRules: Array.isArray(saved.appRules) ? saved.appRules : [],
    skills: { ...DEFAULTS.skills, ...(saved.skills || {}) },
    behavior: (() => {
      const behavior = { ...DEFAULTS.behavior, ...(saved.behavior || {}) };
      delete behavior.compact; // removed feature: ignore legacy config.json
      return behavior;
    })(),
    hearing: { ...DEFAULTS.hearing, ...(saved.hearing || {}) },
    music: {
      ...DEFAULTS.music,
      ...(saved.music || {}),
      spotify: { ...DEFAULTS.music.spotify, ...((saved.music && saved.music.spotify) || {}) },
    },
    apps: { ...DEFAULTS.apps, ...(saved.apps || {}) },
    voice: {
      ...DEFAULTS.voice,
      ...(saved.voice || {}),
      ttsMoods: { ...DEFAULTS.voice.ttsMoods, ...((saved.voice && saved.voice.ttsMoods) || {}) },
    },
    position: { ...DEFAULTS.position, ...(saved.position || {}) },
    shortcuts: { ...DEFAULTS.shortcuts, ...(saved.shortcuts || {}) },
    clips: { ...DEFAULTS.clips, ...(saved.clips || {}) },
  };
  let dirty = false;
  // 0.3.0: gaming.mode 'auto' → 'quiet' (No molestar); keep 'off' / 'comment'.
  if (cache.gaming?.mode === 'auto') {
    cache.gaming.mode = 'quiet';
    dirty = true;
  }
  if (cache.gaming && (cache.gaming.lastMode === 'auto' || !cache.gaming.lastMode)) {
    cache.gaming.lastMode = cache.gaming.mode === 'comment' ? 'comment' : 'quiet';
    dirty = true;
  }
  const localModel = migrateLocalModel(cache.llm);
  cache.llm = localModel.llm;
  if (localModel.changed) dirty = true;
  // [calm] → mood map: drop the old single calm ref from config.json
  if (cache.voice && 'ttsRefCalm' in cache.voice) {
    delete cache.voice.ttsRefCalm;
    dirty = true;
  }
  const reply = migratePublicReply(cache.voice);
  cache.voice = reply.voice;
  if (reply.changed) dirty = true;
  const brains = migrateBrainOrder(cache.llm);
  cache.llm = brains.llm;
  if (brains.changed) dirty = true;
  const geminiModel = migrateGeminiModel(cache.llm);
  cache.llm = geminiModel.llm;
  if (geminiModel.changed) dirty = true;
  if (dirty) persist();
  return cache;
}

function save(patch) {
  const current = mergeSaved(load(), readSaved());
  cache = {
    ...current,
    ...patch,
    llm: { ...DEFAULTS.llm, ...(current.llm || {}), ...(patch.llm || {}) },
    updates: { ...DEFAULTS.updates, ...(current.updates || {}), ...(patch.updates || {}) },
    profile: { ...DEFAULTS.profile, ...(current.profile || {}), ...(patch.profile || {}) },
    guide: { ...DEFAULTS.guide, ...(current.guide || {}), ...(patch.guide || {}) },
    idle: {
      ...DEFAULTS.idle,
      ...(current.idle || {}),
      ...(patch.idle || {}),
      widget: {
        ...DEFAULTS.idle.widget,
        ...(current.idle && current.idle.widget),
        ...(patch.idle && patch.idle.widget),
      },
    },
    fx: { ...DEFAULTS.fx, ...(current.fx || {}), ...(patch.fx || {}) },
    ui: { ...DEFAULTS.ui, ...(current.ui || {}), ...(patch.ui || {}) },
    gaming: { ...DEFAULTS.gaming, ...(current.gaming || {}), ...(patch.gaming || {}) },
    greeting: { ...DEFAULTS.greeting, ...(current.greeting || {}), ...(patch.greeting || {}) },
    comments: { ...DEFAULTS.comments, ...(current.comments || {}), ...(patch.comments || {}) },
    appRules: Array.isArray(patch.appRules) ? patch.appRules : (Array.isArray(current.appRules) ? current.appRules : []),
    skills: { ...DEFAULTS.skills, ...(current.skills || {}), ...(patch.skills || {}) },
    behavior: (() => {
      const behavior = { ...DEFAULTS.behavior, ...(current.behavior || {}), ...(patch.behavior || {}) };
      delete behavior.compact;
      return behavior;
    })(),
    hearing: { ...DEFAULTS.hearing, ...(current.hearing || {}), ...(patch.hearing || {}) },
    music: {
      ...DEFAULTS.music,
      ...(current.music || {}),
      ...(patch.music || {}),
      spotify: {
        ...DEFAULTS.music.spotify,
        ...(current.music && current.music.spotify),
        ...(patch.music && patch.music.spotify),
      },
    },
    apps: { ...DEFAULTS.apps, ...(current.apps || {}), ...(patch.apps || {}) },
    voice: (() => {
      const voice = { ...DEFAULTS.voice, ...(current.voice || {}), ...(patch.voice || {}) };
      voice.ttsMoods = {
        ...DEFAULTS.voice.ttsMoods,
        ...(current.voice && current.voice.ttsMoods),
        ...(patch.voice && patch.voice.ttsMoods),
      };
      delete voice.ttsRefCalm;
      return voice;
    })(),
    position: { ...DEFAULTS.position, ...(current.position || {}), ...(patch.position || {}) },
    shortcuts: { ...DEFAULTS.shortcuts, ...(current.shortcuts || {}), ...(patch.shortcuts || {}) },
    clips: { ...DEFAULTS.clips, ...(current.clips || {}), ...(patch.clips || {}) },
  };
  persist();
  return cache;
}

module.exports = {
  load,
  save,
  filePath: file,
  existedAtLoad: () => existedAtFirstLoad === true,
  DEFAULTS,
  migratePublicReply,
  reviveMigratedTts,
  migrateBrainOrder,
  migrateGeminiModel,
  migrateLocalModel,
};
