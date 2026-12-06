'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createLlm } = require('../src/main/llm');

const MARKER = 'En la ventana de chat lateral:';

test('side-chat system instruction only when src is window', async () => {
  const bodies = [];
  const prev = global.fetch;
  global.fetch = async (_url, init) => {
    bodies.push(JSON.parse(init.body));
    const sse = `data: ${JSON.stringify({ choices: [{ delta: { content: 'ok' } }] })}\n\ndata: [DONE]\n\n`;
    return { ok: true, status: 200, body: new Response(sse).body };
  };
  const llm = createLlm({
    loadConfig: () => ({
      lang: 'es',
      skills: {},
      llm: { provider: 'local', model: 'm', localModel: 'm', baseUrl: 'http://localhost:1235/v1' },
    }),
    personaPath: 'nope',
    memoryPath: 'nope',
    apiKey: () => '',
    localInstalled: () => true,
    ensureLocal: async () => {},
  });
  const systemFor = async (src) => {
    await new Promise((resolve) => llm.chat({
      user: 'hola',
      src,
      onToken() {},
      onDone: resolve,
      onError: resolve,
    }));
    return bodies.at(-1).messages[0].content;
  };
  try {
    const fromWindow = await systemFor('window');
    const fromVoice = await systemFor('voice');
    const fromOverlay = await systemFor(undefined);

    assert.ok(fromWindow.includes(MARKER));
    assert.equal(fromVoice.includes(MARKER), false);
    assert.equal(fromOverlay.includes(MARKER), false);
  } finally {
    global.fetch = prev;
  }
});