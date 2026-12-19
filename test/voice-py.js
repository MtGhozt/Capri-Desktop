'use strict';

// Voice sidecar tests run against voice/.venv. CI has no venv (and we do not install the voice
// stack there), so they skip instead of failing on numpy.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const VOICE = path.join(__dirname, '..', 'voice');
const PY = path.join(VOICE, '.venv', 'Scripts', 'python.exe');
const SKIP_CACHE = path.join(os.tmpdir(), 'capri-voice-py-skip.json');

function py(code) {
  const result = spawnSync(PY, ['-c', code], { encoding: 'utf8', cwd: VOICE, timeout: 120000 });
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || `exit ${result.status}`);
  }
  return String(result.stdout || '').trim();
}

let skipMemo;

function probeSkip() {
  if (!fs.existsSync(PY)) return 'voice/.venv is missing (run voice/setup.ps1)';
  let mtime = 0;
  try { mtime = fs.statSync(PY).mtimeMs; } catch { /* raced with uninstall */ }
  try {
    const cached = JSON.parse(fs.readFileSync(SKIP_CACHE, 'utf8'));
    if (cached.py === PY && cached.mtime === mtime && (cached.reason === false || typeof cached.reason === 'string')) {
      return cached.reason;
    }
  } catch { /* miss */ }
  const probe = spawnSync(PY, ['-c', 'import numpy'], { encoding: 'utf8', cwd: VOICE, timeout: 60000 });
  let reason = false;
  if (probe.status !== 0) {
    const err = String(probe.stderr || probe.stdout || '').trim().split('\n').pop();
    reason = `voice/.venv python cannot import numpy: ${err}`;
  }
  try { fs.writeFileSync(SKIP_CACHE, JSON.stringify({ py: PY, mtime, reason })); } catch { /* ignore */ }
  return reason;
}

// false when the venv can run the sidecar, otherwise the reason to skip the test
function skip() {
  if (skipMemo !== undefined) return skipMemo;
  skipMemo = probeSkip();
  return skipMemo;
}

module.exports = { py, skip, VOICE, PY };
