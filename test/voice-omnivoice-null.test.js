'use strict';

// A zero-filled .py in the HF cache must be logged and purged once, never the venv.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { PY, VOICE, skip } = require('./voice-py');

const SKIP = skip();

test('omnivoice null-byte helpers purge only the HF cache once', { skip: SKIP }, () => {
  const script = path.join(VOICE, 'test_omnivoice_cache.py');
  const result = spawnSync(PY, [script], { encoding: 'utf8', cwd: VOICE, timeout: 120000 });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
});
