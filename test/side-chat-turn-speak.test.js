'use strict';

// Side chat must speak one short line. A blanket stop_speak id 0 is not a
// specific utterance: the sidecar treats 0 as the live id (tts_runtime.stop_speak),
// so if that stop is handled after speak_start it cancels the reply.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

const { createSpeakQueue } = require('../src/main/speak');

function electronStub() {
  const app = {
    getPath: (name) => path.join(os.tmpdir(), 'capri-side-chat-speak', String(name || 'userData')),
    getVersion: () => '0.0.0-test',
    getLocale: () => 'es',
    isPackaged: false,
  };
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  return {
    app,
    shell: { openExternal: () => {} },
    clipboard: { writeText: () => {} },
    BrowserWindow: function BrowserWindow() {},
  };
}

async function withElectron(run) {
  const orig = Module._load;
  Module._load = function stub(request, parent, ...rest) {
    if (request === 'electron') return electronStub();
    return orig.call(this, request, parent, ...rest);
  };
  for (const key of Object.keys(require.cache)) {
    if (key.replace(/\\/g, '/').includes('/src/main/')) delete require.cache[key];
  }
  try {
    return await run(require('../src/main/turn').createTurn);
  } finally {
    Module._load = orig;
  }
}

// Real sidecar rule: missing/0 id means the utterance that is live when the
// message is handled. A stop emitted at the start of the turn can sit behind
// speak_start; applying it there is the silent drop.
function heardAfterLateZeroStop(messages) {
  const msgs = messages.slice();
  const zero = msgs.findIndex((m) => m.type === 'stop_speak' && !Number(m.id));
  if (zero >= 0) {
    const [stop] = msgs.splice(zero, 1);
    const start = msgs.findIndex((m) => m.type === 'speak_start');
    msgs.splice(start >= 0 ? start + 1 : msgs.length, 0, stop);
  }
  let live = 0;
  let accept = true;
  const heard = [];
  for (const msg of msgs) {
    if (msg.type === 'speak_start') {
      live = msg.id;
      accept = true;
    } else if (msg.type === 'stop_speak') {
      const rid = Number(msg.id) || live;
      if (rid && rid < live) continue;
      if (rid === live || !rid) accept = false;
    } else if (msg.type === 'speak' && accept && (Number(msg.id) || live) === live) {
      heard.push(msg.text);
    }
  }
  return heard;
}

function harness(createTurn, { voiceOn, reply }) {
  const sent = [];
  const queue = createSpeakQueue({ send: (msg) => sent.push(msg) });
  const turn = createTurn({
    turns: {
      begin: () => 11,
      noteNoLlm() {},
      noteSend() {},
      noteLlm() {},
      cancel() {},
      settleAudio() {},
      cancelAll() {},
    },
    quitFlow: { pending: false },
    announce: (line) => line,
    showLine: (line) => line,
    followUp: { reply() {}, cancel() {} },
    appReply: (v) => v,
    apps: () => ({
      answer: async () => null,
      command: async () => null,
      confirm: { pending: false },
    }),
    allApps: () => [],
    answerQuit: async () => ({ ok: true }),
    askQuit: () => ({ ok: true }),
    goFixReply: () => ({}),
    goNameReply: () => ({}),
    goWhatsNewReply: () => ({}),
    goAbilitiesReply: () => ({}),
    goSearchReply: () => ({}),
    goReminderReply: () => ({}),
    goSleepReply: () => ({}),
    goWakeReply: () => ({}),
    goClipReply: () => ({}),
    goMicReply: () => ({}),
    goForgetReply: () => ({}),
    pcReply: () => ({}),
    musicReply: () => ({}),
    runReplyAction: () => {},
    sayWithoutLlm: () => {},
    snapScreenForLook: async () => null,
    weatherFallbackLine: async () => null,
    startSpeakTurn: () => (voiceOn ? queue.start(11) : 0),
    resetOverlayInput: () => {},
    getSystemFlow: () => ({
      answer: async () => null,
      command: async () => null,
      pending: false,
      running: false,
    }),
    getSpeakQueue: () => queue,
    getLlm: () => ({
      chat: async ({ onToken, onDone }) => {
        const text = String(reply || '');
        onToken?.(text);
        onDone?.({ text });
        return { provider: 'gemini', model: 'gemini-flash-lite-latest', outcome: 'ok', ms: 1 };
      },
      cancel() {},
    }),
    getLms: () => ({ whenReady: async () => 'ready' }),
    getOverlay: () => ({ webContents: { send() {} } }),
  });
  return { turn, sent };
}

const MIXED = 'Acá va el ejemplo.\n```python\nprint("hola")\n```';

test('side chat speaks the short line even if a zero-id stop lands after speak_start', async () => {
  await withElectron(async (createTurn) => {
    const { turn, sent } = harness(createTurn, { voiceOn: true, reply: MIXED });
    const result = await turn.send('contame un chiste de gatos', { src: 'window' });
    assert.equal(result.ok, true);
    const heard = heardAfterLateZeroStop(sent);
    assert.deepEqual(heard, ['Acá va el ejemplo.']);
    assert.ok(heard.every((line) => !line.includes('print')));
    assert.equal(sent.some((m) => m.type === 'stop_speak' && !Number(m.id)), false);
  });
});

test('overlay chat still streams when voice is on and still stops when voice is off', async () => {
  await withElectron(async (createTurn) => {
    const on = harness(createTurn, { voiceOn: true, reply: 'Hola, choom. Todo bien por acá.' });
    await on.turn.send('contame un chiste de gatos', {});
    assert.equal(on.sent.some((m) => m.type === 'stop_speak'), false);
    assert.ok(on.sent.some((m) => m.type === 'speak' && /Hola/.test(m.text)));

    const off = harness(createTurn, { voiceOn: false, reply: 'Hola, choom. Todo bien por acá.' });
    await off.turn.send('contame un chiste de gatos', {});
    assert.ok(off.sent.some((m) => m.type === 'stop_speak'));
    assert.equal(off.sent.some((m) => m.type === 'speak'), false);
  });
});
