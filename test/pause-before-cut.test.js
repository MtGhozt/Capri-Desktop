'use strict';

// "Pausa antes de cortar" (Ajustes › OÍDO): how much silence ends a command. A 0.7 s pause
// used to cut a sentence at the first thinking pause, so the rest was never transcribed.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
const { pauseBeforeCutMs, PAUSE_LEVELS } = require('../src/main/hearing');
const { sidecarConfig } = require('../src/main/voice-config');

// config.js asks Electron where userData is: point it at a temp dir instead
function freshConfig(dir) {
  const load = Module._load;
  Module._load = function stub(request, ...rest) {
    if (request === 'electron') return { app: { getPath: () => dir } };
    return load.call(this, request, ...rest);
  };
  try {
    const file = require.resolve('../src/main/config');
    delete require.cache[file];
    return require(file);
  } finally {
    Module._load = load;
  }
}

test('Corta / Normal / Larga are 0.8 / 1.4 / 2.2 s, Normal when unknown', () => {
  assert.deepEqual(PAUSE_LEVELS, { short: 800, normal: 1400, long: 2200 });
  assert.equal(pauseBeforeCutMs('short'), 800);
  assert.equal(pauseBeforeCutMs('normal'), 1400);
  assert.equal(pauseBeforeCutMs('long'), 2200);
  assert.equal(pauseBeforeCutMs('LONG'), 2200);
  assert.equal(pauseBeforeCutMs(undefined), 1400); // old configs: the safer pause
  assert.equal(pauseBeforeCutMs('nonsense'), 1400);
});

test('the sidecar receives the pause in milliseconds, not the preset name', () => {
  const cfg = { voice: { pauseBeforeCut: 'long' } };
  assert.equal(sidecarConfig(cfg).commandSilenceMs, 2200);
  assert.equal(sidecarConfig({ voice: {} }).commandSilenceMs, 1400);
});

test('Normal is the default, and an old config.json keeps it', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-pause-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  assert.equal(freshConfig(dir).load().voice.pauseBeforeCut, 'normal');
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ voice: { enabled: true } }));
  assert.equal(freshConfig(dir).load().voice.pauseBeforeCut, 'normal');
});

test('the chosen pause is saved and survives other settings', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-pause-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  freshConfig(dir).save({ voice: { pauseBeforeCut: 'long' } });
  const again = freshConfig(dir);
  assert.equal(again.load().voice.pauseBeforeCut, 'long');
  again.save({ wander: false });
  assert.equal(freshConfig(dir).load().voice.pauseBeforeCut, 'long');
});
