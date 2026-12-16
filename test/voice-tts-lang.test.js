'use strict';

const { test } = require('node:test');
const { spawnSync } = require('node:child_process');
const { skip, VOICE, PY } = require('./voice-py');

test('TTS voice and OmniVoice lang follow es|en', { skip: skip(), timeout: 120000 }, () => {
  const result = spawnSync(
    PY,
    ['-m', 'unittest', '-q', 'test_tts_lang'],
    { encoding: 'utf8', cwd: VOICE, timeout: 120000 },
  );
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || `exit ${result.status}`);
  }
});
