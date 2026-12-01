'use strict';

// Per-skill switches (0.4.0): off means the local matcher is skipped AND her prompt drops that
// skill's instructions, so the model neither tries it nor pays tokens for it.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { SKILLS, normalizeSkills, skillOn } = require('../src/main/skills');
const { classify, matchDirect } = require('../src/main/direct-match');
const { actionTagHelp, ACTION_TAG_HELP } = require('../src/main/mood-tag');
const { createLlm } = require('../src/main/llm');

test('every skill is on by default, and only an explicit false turns one off', () => {
  assert.deepEqual(SKILLS, ['music', 'reminders', 'pcActions', 'quickSearch', 'screen', 'pcSense']);
  assert.ok(Object.values(normalizeSkills()).every((v) => v === true));
  assert.ok(Object.values(normalizeSkills({ music: 'no', junk: false })).every((v) => v === true));
  assert.equal(normalizeSkills({ music: false }).music, false);
  assert.equal(normalizeSkills({ music: false }).reminders, true);
  assert.equal(skillOn({}, 'screen'), true);
  assert.equal(skillOn({ skills: { screen: false } }, 'screen'), false);
});

const PHRASES = [
  ['music', 'poné música', 'music'],
  ['reminders', 'recordame en 5 minutos tomar agua', 'reminder'],
  ['pcActions', 'subí el volumen', 'pc'],
  ['pcActions', 'mi pc anda lenta', 'quick'],
  ['quickSearch', 'buscame pizza en google', 'search'],
];

test('a phrase routes to its matcher until its skill is off, then it goes to the model', () => {
  for (const [skill, phrase, kind] of PHRASES) {
    assert.equal(classify(phrase), kind, `${phrase} on`);
    assert.equal(classify(phrase, { skills: { [skill]: false } }), 'llm', `${phrase} off`);
  }
  assert.equal(classify('mirá mi pantalla'), 'look');
  assert.equal(classify('mirá mi pantalla', { skills: { screen: false } }), 'llm');
});

test('turning one skill off leaves the other matchers alone', () => {
  const skills = { music: false };
  assert.equal(matchDirect('subí el volumen', { skills }), 'pc');
  assert.equal(matchDirect('recordame en 5 minutos tomar agua', { skills }), 'reminder');
  assert.equal(matchDirect('poné música', { skills }), null);
});

test('prompt tags: each skill adds only its own instructions, the basics stay', () => {
  const all = actionTagHelp(normalizeSkills());
  assert.equal(all, ACTION_TAG_HELP);
  const off = actionTagHelp(normalizeSkills({ music: false, reminders: false, pcActions: false }));
  for (const gone of ['[play:', '[music:', '[remind:', '[volume:', '[window:', '[files:', '[info:', '[snip]', '[theme:', '[settings:']) {
    assert.equal(off.includes(gone), false, `${gone} should be omitted`);
  }
  for (const kept of ['[sleep]', '[open:<app>]', 'Nunca digas']) assert.ok(off.includes(kept), kept);
  assert.ok(off.length < all.length * 0.6, 'a bare prompt should be much smaller');
  const musicOnly = actionTagHelp(normalizeSkills({ reminders: false, pcActions: false }));
  assert.ok(musicOnly.includes('[play:') && musicOnly.includes('[music:'));
  assert.equal(musicOnly.includes('[remind:'), false);
});

test('the system prompt sent to the model drops what the skills switch off', async () => {
  const bodies = [];
  const prev = global.fetch;
  global.fetch = async (_url, init) => {
    bodies.push(JSON.parse(init.body));
    const sse = `data: ${JSON.stringify({ choices: [{ delta: { content: 'hola' } }] })}\n\ndata: [DONE]\n\n`;
    return { ok: true, status: 200, body: new Response(sse).body };
  };
  try {
    const systemFor = async (skills) => {
      const llm = createLlm({
        loadConfig: () => ({ lang: 'es', skills, llm: { provider: 'local', model: 'm', localModel: 'm', baseUrl: 'http://localhost:1235/v1' } }),
        personaPath: 'nope', memoryPath: 'nope', apiKey: () => '',
      });
      await new Promise((resolve) => llm.chat({ user: 'hola', onToken() {}, onDone: resolve, onError: resolve }));
      return bodies.at(-1).messages[0].content;
    };
    const full = await systemFor({});
    const lean = await systemFor({ music: false, reminders: false, pcActions: false });
    assert.ok(full.includes('[remind:') && full.includes('[play:'));
    assert.equal(lean.includes('[remind:'), false);
    assert.equal(lean.includes('[play:'), false);
    assert.ok(lean.includes('[sleep]'));
    assert.ok(lean.length < full.length);
  } finally {
    global.fetch = prev;
  }
});
