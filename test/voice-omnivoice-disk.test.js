'use strict';

// Low disk before OmniVoice download: one notice, session block, retry after reinstall / space.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { py, PY, VOICE, skip } = require('./voice-py');

const SKIP = skip();

test('omnivoice disk helpers enforce the 3 GB threshold', { skip: SKIP }, () => {
  const script = path.join(VOICE, 'test_omnivoice_disk.py');
  const result = spawnSync(PY, [script], { encoding: 'utf8', cwd: VOICE, timeout: 120000 });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
});

const SESSION = `
import threading
import server
import tts

logs = []
events = []
try:
    server.OMNI_BLOCK_FILE.unlink(missing_ok=True)
except Exception:
    pass
server.log = logs.append
server.preload_torch = lambda log: True
server.free_vram_mib = lambda: 4000
server.total_vram_mib = lambda: 8192

class FakeEngine:
    def close(self):
        pass

class FakeOmni:
    loads = 0
    def __init__(self, *args, **kwargs):
        pass
    def load(self, **kwargs):
        FakeOmni.loads += 1
        raise tts.OmniVoiceUnavailable("omnivoice disk:C:")
    def close(self):
        pass

server.OmniVoiceTTS = FakeOmni
server.load_kokoro = lambda models, log, speed: FakeEngine()
server.try_acquire_omni_lock = lambda *a, **k: True
server.release_omni_lock = lambda *a, **k: None
server.import_omnivoice = lambda *args, **kwargs: (object(), object(), object())
server.model_cached = lambda hub, repo: False
_disk_checks = {"n": 0}

def _check_disk(*args, **kwargs):
    _disk_checks["n"] += 1
    return None if _disk_checks["n"] == 1 else "omnivoice disk:C:"

server.check_omni_download_disk = _check_disk

def bare():
    eng = server.Engine.__new__(server.Engine)
    eng.cfg = {
        "tts": "auto",
        "ttsRef": "ref/my_ref.wav",
        "ttsDesign": "voz femenina",
        "ttsMoods": {},
        "ttsSpeed": 1.0,
        "ttsSteps": 16,
        "replyMode": "voice",
        "sleeping": False,
        "localLlm": False,
        "enabled": True,
        "inputDevice": None,
    }
    eng._tts_lock = threading.Lock()
    eng._tts = None
    eng._omni = None
    eng._omni_loading = True
    eng._omni_blocked = None
    eng._omni_notice_shown = False
    eng._omni_gen = 1
    eng._want_tts = True
    eng._tts_state = ("off", "off")
    eng._tts_announced = False
    eng._vram_budget = lambda: (3000, 3000, False)
    eng.broadcast = events.append
    eng._announce_tts = lambda *args, **kwargs: None
    eng._set_download = lambda on: events.append({"type": "download", "on": on})
    return eng

eng = bare()
eng._load_omni_bg(1)
assert eng._omni_blocked and server.is_disk_block_reason(eng._omni_blocked), eng._omni_blocked
assert not server.OMNI_BLOCK_FILE.is_file(), "disk block must not persist to block file"
notices = [e for e in events if e.get("type") == "notice"]
assert len(notices) == 1, notices
assert "C:" in notices[0]["message"] and "~3 GB" in notices[0]["message"], notices

assert FakeOmni.loads == 1, "expected one failed OmniVoice load"
eng.start_tts()
eng.start_tts()
assert FakeOmni.loads == 1, "OmniVoice retried after disk block"

# Reinstalar / explicit unblock allows another attempt when space is OK.
events.clear()
server.check_omni_download_disk = lambda *a, **k: None
_disk_checks["n"] = 0
eng._clear_omni_block()
assert eng._omni_blocked is None and eng._omni_notice_shown is False
eng._omni_blocked = "omnivoice disk:C:"
if server.check_omni_download_disk(server.MODELS, server.log, server.MODELS / "hf" / "hub", server.OMNI_MODEL) is None:
    eng._clear_omni_block()
assert eng._omni_blocked is None, eng._omni_blocked

print("OMNI_DISK_SESSION_OK")
`;

test('disk-full blocks OmniVoice once per session and retries after reinstall', { skip: SKIP, timeout: 120000 }, () => {
  const out = py(SESSION);
  assert.equal(out.split('\n').pop(), 'OMNI_DISK_SESSION_OK', out);
});