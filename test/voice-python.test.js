'use strict';

// One Python process for every voice/test_*.py. JS files keep only JS↔Python integration.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { skip, PY, VOICE } = require('./voice-py');

test('voice Python unittest discover', { skip: skip(), timeout: 180000 }, () => {
  const result = spawnSync(PY, ['-m', 'unittest', 'discover', '-s', '.'], {
    encoding: 'utf8',
    cwd: VOICE,
    timeout: 180000,
  });
  const out = `${result.stdout || ''}${result.stderr || ''}`;
  assert.equal(result.status, 0, out);
  const ran = out.match(/Ran (\d+) tests?/);
  assert.ok(ran, `unittest discover did not report a test count:\n${out}`);
  assert.ok(Number(ran[1]) > 0, out);
});
