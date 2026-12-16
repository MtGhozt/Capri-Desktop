'use strict';

// Kokoro loads immediately when it is the chosen engine; stays lazy while OmniVoice is active.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { py, skip } = require('./voice-py');

const CHECK = `
import threading
import server

logs = []
events = []
kokoro_loads = []
server.log = logs.append
server.free_vram_mib = lambda: 4096
server.total_vram_mib = lambda: 8192
server.try_acquire_omni_lock = lambda *a, **k: True
server.release_omni_lock = lambda *a, **k: None
server.resolve_ref = lambda *a, **k: (None, None)

class FakeKokoro:
    def speak(self, text, mood=None, language=None):
        return __import__("numpy").ones(100, dtype="float32"), 24000
    def close(self):
        pass

class SlowOmni:
    def __init__(self, *a, **k):
        pass
    def load(self, **k):
        import time
        time.sleep(0.3)
    def close(self):
        pass

server.load_kokoro = lambda models, log, speed: kokoro_loads.append(1) or FakeKokoro()
server.OmniVoiceTTS = SlowOmni
server.import_omnivoice = lambda *a, **k: (None, None, None)
server.preload_torch = lambda log=None: True
server.model_cached = lambda *a, **k: True
try:
    server.OMNI_BLOCK_FILE.unlink(missing_ok=True)
except Exception:
    pass

def bare(tts="auto", ref="ref/x.wav"):
    eng = server.Engine.__new__(server.Engine)
    eng.cfg = {
        "tts": tts, "ttsRef": ref, "ttsDesign": "voz", "ttsMoods": {},
        "ttsSpeed": 1.0, "ttsSteps": 16, "replyMode": "voice", "sleeping": False,
        "localLlm": False, "enabled": True, "inputDevice": None, "volume": 0.7,
    }
    eng._tts_lock = threading.Lock()
    eng._synth_lock = threading.Lock()
    eng._tts = None
    eng._omni = None
    eng._omni_loading = False
    eng._omni_blocked = None
    eng._omni_notice_shown = False
    eng._omni_gen = 0
    eng._want_tts = False
    eng._tts_state = ("off", "off")
    eng._tts_announced = False
    eng._downloads = 0
    eng._session_tts = None
    eng._reply_mood = None
    eng._last_tts_engine = ""
    eng._vram_budget = lambda: (4000, 4000, False)
    eng.broadcast = events.append
    eng._set_download = lambda on: None
    return eng

# tts=kokoro: load_kokoro immediately
kokoro_loads.clear(); events.clear()
eng = bare("kokoro", None)
eng.start_tts()
assert kokoro_loads == [1], kokoro_loads
assert eng._tts_state == ("kokoro", "ready"), eng._tts_state

# Omni path: Kokoro not loaded until failure
kokoro_loads.clear(); events.clear()
try:
    server.OMNI_BLOCK_FILE.unlink(missing_ok=True)
except Exception:
    pass
eng = bare("auto", "ref/my_ref.wav")
eng.start_tts()
assert eng._omni_loading is True or eng._tts_state[0] == "omnivoice", eng._tts_state
assert kokoro_loads == [], f"Kokoro loaded during Omni start: {kokoro_loads}"
import time
deadline = time.time() + 2
while eng._omni_loading and time.time() < deadline:
    time.sleep(0.02)
assert kokoro_loads == [], f"Kokoro loaded after Omni success: {kokoro_loads}"
assert eng._omni is not None, "OmniVoice did not finish"

print("KOKORO_LAZY_OK")
`;

test('Kokoro is eager only when it is the main engine', { timeout: 120000, skip: skip() }, () => {
  const out = py(CHECK);
  assert.equal(out.split('\n').pop(), 'KOKORO_LAZY_OK', out);
});
