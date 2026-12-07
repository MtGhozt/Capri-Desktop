'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { VOICE } = require('./voice-py');

function pythonForVoiceTests() {
  const venvPy = path.join(VOICE, '.venv', 'Scripts', 'python.exe');
  if (fs.existsSync(venvPy)) return venvPy;
  const py311 = spawnSync('py', ['-3.11', '-c', 'import sys; print(sys.executable)'], { encoding: 'utf8' });
  if (py311.status === 0 && py311.stdout.trim()) return py311.stdout.trim();
  const py = spawnSync('python', ['-c', 'import sys; print(sys.executable)'], { encoding: 'utf8' });
  if (py.status === 0 && py.stdout.trim()) return py.stdout.trim();
  return null;
}

const PY = pythonForVoiceTests();
const SKIP = PY ? false : 'Python 3.11+ not found for repair_null_bytes tests';

test('repair_null_bytes scan detects zero-filled py files', { skip: SKIP }, () => {
  const script = path.join(VOICE, 'test_repair_null_bytes.py');
  const result = spawnSync(PY, [script], { encoding: 'utf8', cwd: VOICE, timeout: 120000 });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
});