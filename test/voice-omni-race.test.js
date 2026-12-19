'use strict';

// Concurrent OmniVoice loads used to race (dtype float!=Half), announce Kokoro fallback, then
// leave the UI on Kokoro even when a later load reached ready with the clone.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('main warns on single-instance quit and voice.js checks OmniVoice lock', () => {
  const main = require('./main-source');
  assert.match(main, /requestSingleInstanceLock/);
  assert.match(main, /another Capri is already running/);
  // turns 2 and 4: a reply that lands while the clone loads is sent, not skipped as silence
  assert.match(main, /if \(!voiceReplyOn\(\) \|\| !speakQueue\) return 0;/);
  assert.doesNotMatch(main, /function ttsOn/);
  const voice = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'voice.js'), 'utf8');
  assert.match(voice, /\.omnivoice\.lock/);
  assert.match(voice, /another Capri\/sidecar may be loading/);
});
