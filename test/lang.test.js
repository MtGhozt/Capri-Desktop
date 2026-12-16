'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { resolveLang } = require('../src/main/lang');
const { createLlm } = require('../src/main/llm');
const { sidecarConfig } = require('../src/main/voice-config');
const { createWeather } = require('../src/main/weather');
const { run, setLastFileHits } = require('../src/main/pc-actions');
const { skip, VOICE, PY } = require('./voice-py');

test('resolveLang is only es or en', () => {
  assert.equal(resolveLang('es', ['en-US']), 'es');
  assert.equal(resolveLang('en', ['es-CR']), 'en');
  assert.equal(resolveLang('auto', ['es-CR', 'en-US']), 'es');
  assert.equal(resolveLang('auto', ['en-US']), 'en');
  assert.equal(resolveLang('auto', ['fr-FR']), 'en');
  assert.equal(resolveLang('auto', ['pt-BR', 'es-ES']), 'en');
  assert.equal(resolveLang('fr', ['es-MX']), 'es');
  assert.equal(resolveLang('auto', []), 'en');
  assert.equal(resolveLang('auto', ['', null, 'es']), 'es');
});

test('sidecar whisper language follows resolved lang', () => {
  const voice = { enabled: true, language: 'es' };
  assert.equal(sidecarConfig({ lang: 'en', voice }).language, 'en');
  assert.equal(sidecarConfig({ lang: 'es', voice: { ...voice, language: 'en' } }).language, 'es');
});

function stubFetch() {
  const bodies = [];
  const real = global.fetch;
  global.fetch = async (_url, opts) => {
    bodies.push(JSON.parse(opts.body));
    return new Response('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n', {
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
    });
  };
  return { bodies, restore: () => { global.fetch = real; } };
}

test('system prompt speaks English or Spanish with the resolved lang', async () => {
  const stub = stubFetch();
  const prompt = async (lang) => {
    const llm = createLlm({
      loadConfig: () => ({
        lang,
        llm: { provider: 'local', model: 'm', localModel: 'm', baseUrl: 'http://127.0.0.1:9/v1' },
      }),
      personaPath: 'nope',
      memoryPath: 'nope',
      localInstalled: () => true,
      ensureLocal: async () => {},
    });
    await llm.chat({ user: 'hi', onToken() {}, onDone() {}, onError() {} });
    return stub.bodies.at(-1).messages[0].content;
  };
  try {
    const en = await prompt('en');
    assert.match(en, /Always speak English/);
    assert.match(en, /you are still Capri, never another AI/i);
    assert.doesNotMatch(en, /Always speak Spanish/);
    const es = await prompt('es');
    assert.match(es, /Always speak Spanish/);
    assert.match(es, /nunca otra IA/);
    assert.doesNotMatch(es, /Always speak English/);
  } finally {
    stub.restore();
  }
});

test('lang=en system prompt uses the English persona, not the Spanish one', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const personaPath = path.join(__dirname, '..', 'src', 'main', 'defaults', 'persona.md');
  const stub = stubFetch();
  const llm = createLlm({
    loadConfig: () => ({
      lang: 'en',
      llm: { provider: 'local', model: 'm', localModel: 'm', baseUrl: 'http://127.0.0.1:9/v1' },
    }),
    personaPath,
    memoryPath: 'nope',
    localInstalled: () => true,
    ensureLocal: async () => {},
  });
  try {
    assert.match(llm.personaText(), /two seconds of drama/);
    assert.doesNotMatch(llm.personaText(), /Mae esperá|voseo|jajaja|sos mi humano/);
    await llm.chat({ user: 'hi', onToken() {}, onDone() {}, onError() {} });
    const prompt = stub.bodies.at(-1).messages[0].content;
    assert.match(prompt, /Always speak English/);
    assert.match(prompt, /two seconds of drama/);
    assert.doesNotMatch(prompt, /Mae esperá|voseo|jajaja|sos mi humano|Escuchá,/);
    assert.match(prompt, /Never say you are playing/);
    assert.doesNotMatch(prompt, /Nunca digas|usá \[remind/);
    const es = createLlm({ loadConfig: () => ({ lang: 'es' }), personaPath });
    assert.match(es.personaText(), /voseo/);
    assert.match(es.personaText(), /Mae esperá/);
  } finally {
    stub.restore();
  }
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'capri-persona-en-'));
  const file = path.join(dir, 'persona.md');
  fs.writeFileSync(file, 'SPANISH PERSONA v1', 'utf8');
  fs.writeFileSync(path.join(dir, 'persona-en.md'), 'ENGLISH PERSONA v1', 'utf8');
  let lang = 'en';
  const live = createLlm({ loadConfig: () => ({ lang }), personaPath: file });
  assert.match(live.personaText(), /^ENGLISH PERSONA v1$/);
  fs.writeFileSync(path.join(dir, 'persona-en.md'), 'ENGLISH PERSONA v2', 'utf8');
  assert.match(live.personaText(), /^ENGLISH PERSONA v1$/);
  const re = live.reloadPersona();
  assert.equal(re.ok, true);
  assert.match(live.personaText(), /^ENGLISH PERSONA v2$/);
  lang = 'es';
  assert.match(live.reloadPersona() && live.personaText(), /^SPANISH PERSONA v1$/);
});

test('geocoding language follows resolved lang', async () => {
  let url = '';
  const weather = createWeather({
    lang: () => 'en',
    fetchImpl: async (href) => {
      url = String(href);
      return {
        ok: true,
        json: async () => ({
          results: [{ name: 'Madrid', country: 'Spain', country_code: 'ES', latitude: 1, longitude: 2, timezone: 'Europe/Madrid' }],
        }),
      };
    },
  });
  const place = await weather.resolvePlace('Madrid');
  assert.equal(place.ok, true);
  assert.match(url, /language=en/);
});

test('file dates follow resolved lang', async () => {
  setLastFileHits([]);
  const rows = [
    { name: 'gastos.xlsx', path: 'C:\\Users\\x\\Documents\\gastos.xlsx', dir: 'C:\\Users\\x\\Documents', mtime: '2024-06-01T12:00:00.000Z' },
    { name: 'gastos-old.xlsx', path: 'C:\\Users\\x\\Downloads\\gastos-old.xlsx', dir: 'C:\\Users\\x\\Downloads', mtime: '2023-01-15T12:00:00.000Z' },
  ];
  const find = (lang) => run(
    { kind: 'files', value: 'excel|gastos', fileKind: 'excel', words: ['gastos'] },
    { platform: 'win32', lang, powershell: async () => JSON.stringify(rows) },
  );
  const en = await find('en');
  const es = await find('es');
  assert.match(en.line, /6\/1\/2024|Jun/);
  assert.match(es.line, /1\/6\/2024|jun/i);
  assert.notEqual(en.line, es.line);
});

test('whisper transcribe language is en', { skip: skip(), timeout: 120000 }, () => {
  const result = spawnSync(
    PY,
    ['-m', 'unittest', '-q', 'test_server_config.WhisperLanguageTests'],
    { encoding: 'utf8', cwd: VOICE, timeout: 120000 },
  );
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || `exit ${result.status}`);
  }
});
