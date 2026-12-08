'use strict';

// Two voice UX fixes: a first-time model download says so instead of looking frozen, and the
// reply text is shown before the audio finishes generating.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (...parts) => fs.readFileSync(path.join(__dirname, '..', ...parts), 'utf8');

test('only a model missing from the HF cache announces a download', () => {
  const tts = read('voice', 'tts.py');
  assert.match(tts, /def model_cached\(cache_dir: Path, repo_id: str\)/);
  assert.match(tts, /models--/);
  assert.match(tts, /snapshots/);

  const stt = read('voice', 'stt.py');
  const ttsRuntime = read('voice', 'tts_runtime.py');
  // OmniVoice and Whisper both gate the message on the cache check
  assert.match(ttsRuntime, /model_cached\(hub, S\.OMNI_MODEL\)/);
  assert.match(ttsRuntime, /S\.omni_hub_dir\(S\.MODELS\)/);
  assert.match(stt, /model_cached\(root, S\.WHISPER_REPOS\.get\(name/);
  assert.match(ttsRuntime, /def _set_download/);
  assert.match(ttsRuntime, /"state": "downloading"/);
});

test('the download message reaches the voice bar, cached loads keep saying Cargando voz', () => {
  const app = require('./app-source');
  assert.match(app, /evt\.state === 'downloading'/);
  assert.match(app, /Descargando voz \(solo la primera vez, puede tardar varios minutos\)/);

  const bubble = read('src', 'renderer', 'js', 'bubble.js');
  assert.match(bubble, /setVoiceLoading\(on, progress = null, label = null\)/);
  assert.match(bubble, /label\s*\n?\s*\|\| \(hasProgress \? `Cargando voz/);
});

test('setup details are readable, selectable and copyable', () => {
  const menu = require('./menu-source');
  assert.match(menu, /'Copiar detalles'/);
  assert.match(menu, /navigator\.clipboard\.writeText\(install\.lines\.join\('\\n'\)\)/);
  assert.match(menu, /copy\.textContent = 'Copiado'/);
  assert.match(menu, /copy\.textContent = 'Copiar detalles'; \}, 1600\)/);
  assert.match(menu, /clearTimeout\(copy\.resetTimer\)/);

  const css = read('src', 'renderer', 'styles', 'capri.css');
  const log = css.slice(css.indexOf('.appmenu__voice-log'), css.indexOf('.appmenu__voice-source'));
  assert.match(log, /user-select: text/);
  assert.match(log, /font-size: 12px/);
  assert.match(log, /max-height: 180px/);
});

test('the reply text is sent before TTS flush, and shown once', () => {
  const chat = read('src', 'main', 'turn.js'); // the turn body lives in turn.js now
  const onDone = chat.slice(chat.indexOf('onDone: (payload) => {'));
  const shown = onDone.indexOf("webContents.send('chat:done', payload)");
  const flush = onDone.indexOf('getSpeakQueue()?.flush(speakId)');
  assert.ok(shown > 0, 'chat:done is sent');
  assert.ok(flush > shown, 'audio flush comes after the text');

  const bubble = read('src', 'renderer', 'js', 'bubble.js');
  const done = bubble.slice(bubble.indexOf('onDone(text) {'), bubble.indexOf('onError(payload) {'));
  // empty string clears a streamed tool-call leak; don't fall back to replyText
  assert.match(done, /typeof text === 'string' \? text/);
  assert.doesNotMatch(done, /this\.replyText \+=/);
});
