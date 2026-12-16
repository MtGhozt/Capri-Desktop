'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const q = require('../src/main/quick-command');
const { classify } = require('../src/main/direct-match');

const kind = (text) => q.parseQuickCommand(text)?.kind || null;

test('quick phrases parse to their kind', () => {
  const rows = [
    ['¿Por qué está lenta mi PC?', 'topProcesses'],
    ['mi pc anda lenta', 'topProcesses'],
    ['qué está consumiendo más', 'topProcesses'],
    ['No me anda el internet', 'internet'],
    ['revisá el internet', 'internet'],
    ['no tengo internet', 'internet'],
    ['Qué se abre al iniciar', 'startup'],
    ['apps de inicio', 'startup'],
    ['Traé la ventana perdida', 'offscreen'],
    ['ventana fuera de pantalla', 'offscreen'],
    ['Liberá espacio', 'cleanup'],
    ['limpiá temporales', 'cleanup'],
    ['Actualizá mis apps', 'winget'],
    ['actualizá programas', 'winget'],
    ['subí el brillo', 'brightness'],
    ['bajá el brillo', 'brightness'],
    ['brillo al 50%', 'brightness'],
    ['abrí bluetooth', 'settings'],
    ['abrí la salida de sonido', 'settings'],
  ];
  for (const [text, want] of rows) assert.equal(kind(text), want, text);
  assert.deepEqual(q.parseQuickCommand('brillo al 50%'), { kind: 'brightness', mode: 'set', value: 50 });
  assert.equal(q.parseQuickCommand('brillo al 150'), null);
  assert.equal(q.parseQuickCommand('abrí bluetooth').page, 'bluetooth');
  assert.equal(q.parseQuickCommand('abrí el sonido').page, 'sound');
});

test('no clash with volume, music, search, reminders, mic or the model', () => {
  const rows = [
    ['subí el volumen', 'pc'], ['silencio', 'pc'], ['apagá la música', 'music'], ['poné música', 'music'],
    ['buscame pizza en Google', 'search'], ['recordá en 5 minutos', 'reminder'],
    ['muteá el micrófono', 'micMute'], ['activá el micrófono', 'micUnmute'],
    ['limpia la memoria', 'llm'], ['limpia la memoria RAM', 'llm'], ['actualizá la fecha', 'llm'],
    ['la pc es lenta de por sí', 'llm'], ['subí', 'llm'], ['abrí la ventana', 'llm'],
    ['qué es consumir', 'llm'], ['no me anda la impresora', 'llm'],
    ['liberá espacio', 'quick'], ['brillo al 50%', 'quick'], ['actualizá mis apps', 'quick'],
  ];
  for (const [text, want] of rows) assert.equal(classify(text), want, text);
});

test('top 3 processes: RAM summary, or CPU when something burns it', () => {
  const GB = 1024 ** 3;
  const rows = [
    { n: 'chrome', c: 4, m: 1.2 * GB }, { n: 'chrome#1', c: 2, m: 1.2 * GB },
    { n: 'discord', c: 1, m: 0.8 * GB }, { n: 'spotify', c: 1, m: 0.5 * GB },
    { n: 'code', c: 1, m: 0.2 * GB }, { n: '_Total', c: 400, m: 9 * GB }, { n: 'Idle', c: 300, m: 0 },
  ];
  const list = q.aggregateProcesses(rows, 4);
  assert.equal(list.length, 4);
  assert.equal(q.formatTopProcesses(list), 'Lo que más RAM ocupa: Chrome usa 2,4 GB de RAM, Discord usa 819 MB de RAM y Spotify usa 512 MB de RAM.');
  const busy = q.aggregateProcesses([{ n: 'ffmpeg', c: 200, m: GB }, { n: 'a', c: 20, m: 1 }], 4);
  assert.match(q.formatTopProcesses(busy), /^Lo que más CPU gasta: Ffmpeg usa 50% de CPU/);
  assert.equal(q.formatTopProcesses([]), 'No pude ver los procesos ahora.');
  assert.match(q.formatTopProcesses(list, 'en'), /^What's using the most RAM: Chrome is using 2\.4 GB of RAM/);
  assert.doesNotMatch(q.formatTopProcesses(list, 'en'), /RAM ocupa|usa /);
  assert.match(q.internetLine('ok', 'en'), /All good/);
  assert.match(q.formatStartup(['A', 'B'], 'en'), /^Startup opens 2: A and B/);
});

test('internet diagnosis states', async () => {
  const ok = { adapter: () => true, gateway: () => '192.168.0.1', ping: () => true, dns: () => true, https: () => true };
  const state = (over) => q.diagnoseInternet({ ...ok, ...over });
  assert.equal(await state({}), 'ok');
  assert.equal(await state({ adapter: () => false }), 'wifi');
  assert.equal(await state({ gateway: () => null }), 'wifi');
  assert.equal(await state({ ping: () => false, dns: () => false, https: () => false }), 'router');
  assert.equal(await state({ dns: () => false, https: () => false }), 'dns');
  assert.equal(await state({ https: () => false }), 'web');
  assert.equal(await state({ ping: () => false }), 'ok'); // router ignores ping, the rest works
  assert.equal(await state({ dns: () => { throw new Error('x'); } }), 'dns');
  for (const s of ['wifi', 'router', 'dns', 'web', 'ok']) assert.ok(q.internetLine(s).length > 10);
});

test('startup, offscreen, brightness and size formatting', () => {
  assert.match(q.formatStartup(['A', 'B', 'A']), /^Al iniciar se abren 2: A y B\. ¿Abro la configuración/);
  assert.match(q.formatStartup(Array.from({ length: 10 }, (_, i) => `App${i}`)), / y 2 más\./);
  assert.equal(q.formatStartup([]), 'No encontré apps de inicio activas.');
  assert.equal(q.formatOffscreen(0), 'No hay ninguna ventana fuera de pantalla.');
  assert.equal(q.formatOffscreen(1), 'Listo, traje 1 ventana de vuelta.');
  assert.equal(q.formatOffscreen(3), 'Listo, traje 3 ventanas de vuelta.');
  assert.equal(q.nextBrightness(50, { mode: 'up' }), 60);
  assert.equal(q.nextBrightness(5, { mode: 'down' }), 0);
  assert.equal(q.nextBrightness(95, { mode: 'up' }), 100);
  assert.equal(q.nextBrightness(50, { mode: 'set', value: 30 }), 30);
});

test('winget list parsing', () => {
  const out = 'Name        Id          Version  Available  Source\n-----------------------------------------------\nGit         Git.Git     2.1      2.2        winget\nVLC media   VideoLAN.VLC 3.0     3.1        winget\n2 upgrades available.\n';
  assert.deepEqual(q.parseWingetList(out), ['Git', 'VLC media']);
  assert.deepEqual(q.parseWingetList('No installed package found matching input criteria.'), []);
});

function flow(over = {}) {
  const calls = [];
  const said = [];
  let now = 0;
  const track = (name, value) => (...a) => { calls.push(name); return typeof value === 'function' ? value(...a) : value; };
  const run = {
    cores: 1,
    tempSizes: track('tempSizes', { temp: 1024 ** 3, bin: 0 }),
    cleanTemp: track('cleanTemp'),
    wingetAvailable: track('wingetAvailable', true),
    wingetList: track('wingetList', 'Name Id\n-----\nGit  Git.Git  1  2  winget\n'),
    wingetUpgrade: track('wingetUpgrade'),
    startup: track('startup', ['Steam']),
    ...over,
  };
  const { createConfirm } = require('../src/main/app-confirm');
  const f = q.createQuickFlow({
    run, say: (t) => { said.push(t); return t; }, openExternal: track('open'), confirm: createConfirm({ now: () => now, ttlMs: 1000 }),
  });
  return { f, calls, said, tick: (ms) => { now += ms; } };
}

test('cleanup never runs without a yes', async () => {
  const a = flow();
  const asked = await a.f.command({ kind: 'cleanup' });
  assert.match(asked.line, /1\.0 GB|1,0 GB en temporales/);
  assert.equal(a.f.pending.type, 'cleanup');
  assert.ok(!a.calls.includes('cleanTemp'));
  for (const reply of ['no', 'otra cosa', 'qué hora es']) {
    const b = flow();
    await b.f.command({ kind: 'cleanup' });
    await b.f.answer(reply);
    assert.ok(!b.calls.includes('cleanTemp'), reply);
    assert.equal(b.f.pending, null);
  }
  const late = flow();
  await late.f.command({ kind: 'cleanup' });
  late.tick(5000);
  assert.equal(await late.f.answer('sí'), null);
  assert.ok(!late.calls.includes('cleanTemp'));
  await a.f.answer('sí');
  assert.equal(a.calls.filter((c) => c === 'cleanTemp').length, 1);
});

test('winget upgrade --all never runs without a yes', async () => {
  const a = flow();
  const asked = await a.f.command({ kind: 'winget' });
  assert.match(asked.line, /^Hay 1 para actualizar: Git/);
  assert.ok(!a.calls.includes('wingetUpgrade'));
  await a.f.answer('no');
  assert.ok(!a.calls.includes('wingetUpgrade'));
  const b = flow();
  await b.f.command({ kind: 'winget' });
  await b.f.answer('dale');
  assert.equal(b.calls.filter((c) => c === 'wingetUpgrade').length, 1);
  const none = flow({ wingetAvailable: () => false });
  assert.equal((await none.f.command({ kind: 'winget' })).ok, false);
  assert.equal(none.f.pending, null);
  const upToDate = flow({ wingetList: () => 'No installed package found.' });
  assert.equal((await upToDate.f.command({ kind: 'winget' })).line, 'Tus apps ya están al día.');
});

test('startup offers settings, opens only on yes; failures never throw', async () => {
  const a = flow();
  assert.match((await a.f.command({ kind: 'startup' })).line, /Steam/);
  assert.ok(!a.calls.includes('open'));
  await a.f.answer('sí');
  assert.ok(a.calls.includes('open'));
  const bad = flow({ startup: () => { throw new Error('boom'); } });
  assert.deepEqual(await bad.f.command({ kind: 'startup' }), { ok: false, line: 'No pude hacer eso en la PC.' });
});

test('brightness falls back to display settings when the monitor has no WMI control', async () => {
  const set = [];
  const a = flow({ getBrightness: () => null, setBrightness: (l) => set.push(l) });
  assert.equal((await a.f.command({ kind: 'brightness', mode: 'up' })).ok, false);
  assert.deepEqual(set, []);
  assert.ok(a.calls.includes('open'));
  const b = flow({ getBrightness: () => 40, setBrightness: (l) => set.push(l) });
  assert.equal((await b.f.command({ kind: 'brightness', mode: 'up' })).line, 'Brillo al 50%.');
  assert.deepEqual(set, [50]);
});
