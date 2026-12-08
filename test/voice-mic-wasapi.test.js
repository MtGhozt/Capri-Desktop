'use strict';

// WASAPI mics often reject 16 kHz capture: open at native rate, resample for STT, retry once.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { skip, VOICE, PY } = require('./voice-py');

test('mic capture uses native sample rate with bounded retry', { skip: skip(), timeout: 120000 }, () => {
  const result = spawnSync(
    PY,
    ['-m', 'unittest', '-q', 'test_server_config.MicDeviceTests'],
    { encoding: 'utf8', cwd: VOICE, timeout: 120000 },
  );
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || `exit ${result.status}`);
  }
});