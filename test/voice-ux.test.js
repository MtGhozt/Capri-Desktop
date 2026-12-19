'use strict';

// Reply text is shown before TTS flush; download label wiring in app (voice state in voice-ws / Python tests).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (...parts) => fs.readFileSync(path.join(__dirname, '..', ...parts), 'utf8');

test('the reply text is sent before TTS flush, and shown once', () => {
  const chat = read('src', 'main', 'turn.js'); // the turn body lives in turn.js now
  const onDone = chat.slice(chat.indexOf('onDone: (payload) => {'));
  const shown = onDone.indexOf("sendOverlay('chat:done', payload)");
  const flush = onDone.indexOf('getSpeakQueue()?.flush(speakId)');
  assert.ok(shown > 0, 'chat:done is sent');
  assert.ok(flush > shown, 'audio flush comes after the text');

  const bubble = read('src', 'renderer', 'js', 'bubble.js');
  const done = bubble.slice(bubble.indexOf('onDone(text) {'), bubble.indexOf('onError(payload) {'));
  // empty string clears a streamed tool-call leak; don't fall back to replyText
  assert.match(done, /typeof text === 'string' \? text/);
  assert.doesNotMatch(done, /this\.replyText \+=/);
});