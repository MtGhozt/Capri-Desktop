'use strict';

// "¿Qué sabés hacer?": the trigger phrases and the short list built from real commands.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isAbilitiesCommand, abilitiesLines } = require('../src/main/abilities');

test('recognizes the abilities questions, with or without the wake word', () => {
  for (const text of [
    '¿Qué sabés hacer?',
    'que sabes hacer',
    '¿qué podés hacer?',
    'que podes hacer',
    'Capri, ¿qué sabés hacer?',
    'ayuda',
    '¿Ayuda?',
    'en qué me ayudás',
    'en que me ayudas',
  ]) {
    assert.equal(isAbilitiesCommand(text), true, text);
  }
});

test('other questions stay with the model', () => {
  for (const text of [
    'me das una ayuda',
    'ayudame con esto',
    'qué haces',
    'qué hay de nuevo',
    'qué hora es',
    'pon música',
  ]) {
    assert.equal(isAbilitiesCommand(text), false, text);
  }
});

test('the summary is 4–6 short lines covering the main abilities', () => {
  const lines = abilitiesLines();
  assert.ok(lines.length >= 4 && lines.length <= 6, String(lines.length));
  for (const line of lines) assert.ok(line.length < 90, line);
  const all = lines.join(' ');
  assert.match(all, /recordatorios|Google Calendar/i);
  assert.match(all, /música|Spotify|YouTube Music|Namida/i);
  assert.match(all, /PC|volumen|ventanas|archivos/i);
  assert.match(all, /busc/i);
  assert.match(all, /juegos|No molestar/i);
  const english = abilitiesLines(undefined, 'en').join(' ');
  assert.match(english, /reminders|Google Calendar/i);
  assert.match(english, /Spotify/);
  assert.doesNotMatch(english, /recordatorios|música|auriculares|buscame/i);
});

test('0.4.0: mentions diagnostics/cleanup and PC awareness, within 6 short lines', () => {
  const all = abilitiesLines().join(' ');
  assert.match(all, /diagn[óo]stico|limpieza/i);
  assert.match(all, /auriculares|cargador|bater[ií]a/i);
});

test('a skill that is off drops its line from the summary', () => {
  const full = abilitiesLines();
  const lean = abilitiesLines({ music: false, reminders: false, pcSense: false, quickSearch: false });
  assert.ok(lean.length < full.length);
  const all = lean.join(' ');
  assert.doesNotMatch(all, /recordatorios|Spotify/i);
  assert.doesNotMatch(all, /auriculares/i);
  assert.doesNotMatch(all, /buscame/i);
  assert.match(all, /PC/);
  assert.deepEqual(abilitiesLines({ pcActions: true }), full);
});
