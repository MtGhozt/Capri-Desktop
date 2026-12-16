'use strict';

// What the voice sidecar receives in its `config` message. The microphone lives in
// voice.enabled: off means the sidecar drops the stream (no audio, no wake word) while
// TTS and typing keep working. `sleeping` lets it release TTS after a long DORMANT spell.

const { isCloud } = require('./chat-providers');
const { pauseBeforeCutMs } = require('./hearing');
const { uiLabels } = require('./ui-labels');

function micActive(cfg) {
  return cfg?.voice?.enabled !== false;
}

function sidecarConfig(cfg, state = {}) {
  return {
    ...(cfg?.voice || {}),
    enabled: micActive(cfg),
    muted: Boolean(cfg?.muted),
    volume: cfg?.volume,
    sleeping: Boolean(state.sleeping),
    // Fullscreen game: skip wake detection but keep the mic for push-to-talk.
    wakeMuted: Boolean(state.wakeMuted),
    llmBaseUrl: cfg?.llm?.baseUrl || 'http://localhost:1235/v1',
    // The sidecar's VAD reads milliseconds; the Ajustes preset is the friendly name.
    commandSilenceMs: pauseBeforeCutMs(cfg?.voice?.pauseBeforeCut),
    // With a cloud provider no local model is ever loaded, so the sidecar must not keep VRAM free
    // for Gemma: it was skipping OmniVoice (her real voice) and answering in Kokoro's instead.
    localLlm: !isCloud(cfg?.llm?.provider),
    // Resolved speech lang (es|en) wins over the legacy voice.language field.
    language: cfg?.lang === 'en' ? 'en' : 'es',
  };
}

// Ajustes › AUDIO says why she is quiet when you asked for VOZ, instead of staying silent.
// A loading engine is not a failure: it gets its own wait line, and only a real one is reported.
function voiceStatus(cfg, { running = true, tts = null, sleeping = false, lang } = {}) {
  const L = uiLabels(lang === 'en' || cfg?.lang === 'en' ? 'en' : 'es').voiceStatus;
  if (String(cfg?.voice?.replyMode || 'blips').toLowerCase() !== 'voice') return '';
  if (String(cfg?.voice?.tts || 'off').toLowerCase() === 'off') return L.voiceOff;
  if (!running) return L.sidecarDown;
  if (tts?.state === 'downloading') return L.downloading;
  if (tts?.state === 'loading') return L.loading;
  // DORMANT releases TTS on purpose: that is not a start failure.
  if (tts?.engine === 'off') {
    if (sleeping || tts?.reason === 'sleeping') return '';
    return L.ttsFailed;
  }
  if (tts?.state === 'fallback') return L.kokoroFallback;
  return '';
}

module.exports = { micActive, sidecarConfig, voiceStatus };
