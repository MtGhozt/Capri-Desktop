'use strict';

// In-game "Comentar": stay behind the quiet overlay gates, voice a short pool line at most
// every GAME_COMMENT_MS. Never focus, never capture the mouse, never control the game.

const GAME_COMMENT_MS = 8 * 60_000;

const { uiLabels } = require('./ui-labels');

function commentWarn(lang) {
  return uiLabels(lang === 'en' ? 'en' : 'es').gaming.commentWarn;
}

const COMMENT_WARN = commentWarn('es');

/** @returns {'quiet'|'comment'|'off'} */
function normalizeGamingMode(mode) {
  if (mode === 'comment') return 'comment';
  if (mode === 'off') return 'off';
  return 'quiet'; // 'quiet', legacy 'auto', or anything else
}

/** Comentar opt-in: speak if the sidecar is up — replyMode does not gate it. */
function gameCommentVoiceReady({ muted = false, connected = false, tts = 'off' } = {}) {
  if (muted) return false;
  if (!connected) return false;
  const kind = String(tts || 'off').toLowerCase();
  return kind !== 'off' && kind !== 'none' && kind !== 'false';
}

function canGameComment({
  mode,
  gameActive = false,
  lastAt = 0,
  now = Date.now(),
  voiceOn = false,
  busy = false,
} = {}) {
  if (normalizeGamingMode(mode) !== 'comment') return false;
  if (!gameActive) return false;
  if (!voiceOn || busy) return false;
  if (now - lastAt < GAME_COMMENT_MS) return false;
  return true;
}

/** Pool kind: screen context only when shareScreen is already on; else generic. */
function gameCommentKind({ shareScreen = false, context = null } = {}) {
  if (!shareScreen) return 'comentar';
  return context || 'comentar';
}

module.exports = {
  GAME_COMMENT_MS,
  COMMENT_WARN,
  commentWarn,
  normalizeGamingMode,
  gameCommentVoiceReady,
  canGameComment,
  gameCommentKind,
};
