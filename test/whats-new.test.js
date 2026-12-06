'use strict';

// "Qué hay de nuevo" after an update, and on demand ("¿qué hay de nuevo?").

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { NOTES, notesFor, bootNotes, isWhatsNewCommand } = require('../src/main/whats-new');

test('0.2.7 has 2–3 short lines, Gemini, identity and the reminder/voice corrections', () => {
  const lines = notesFor('0.2.7');
  assert.equal(Array.isArray(lines), true);
  assert.ok(lines.length >= 2 && lines.length <= 3);
  for (const line of lines) assert.ok(line.length < 120);
  const all = lines.join(' ');
  assert.match(all, /Gemini/);
  assert.match(all, /voz alta/i);
  assert.match(all, /modelo/i);
  assert.match(all, /desde la 0\.2\.6/);
  assert.match(all, /GPU compatible/);
});

test('0.2.6 has 2–3 short lines', () => {
  const lines = notesFor('0.2.6');
  assert.equal(Array.isArray(lines), true);
  assert.ok(lines.length >= 2 && lines.length <= 3);
  for (const line of lines) assert.ok(line.length < 120);
});

test('0.2.8 has 2–4 short lines about weather, reminders, clip and polish', () => {
  const lines = notesFor('0.2.8');
  assert.equal(Array.isArray(lines), true);
  assert.ok(lines.length >= 2 && lines.length <= 4);
  for (const line of lines) assert.ok(line.length < 120);
  const all = lines.join(' ');
  assert.match(all, /clima|feriados/i);
  assert.match(all, /12h|24h|recordatorios/i);
  assert.match(all, /Game Bar|NVIDIA|ShadowPlay|Win\+Alt\+G/i);
  assert.match(all, /menú|voz|pantalla/i);
});

test('a version with no entry says nothing', () => {
  assert.equal(notesFor('0.2.3'), null);
  assert.equal(notesFor('v9.9.9'), null);
});

test('fresh install: no bubble, nothing seen yet', () => {
  assert.equal(bootNotes({ version: '0.2.4', lastSeenVersion: '' }), null);
  assert.equal(bootNotes({ version: '0.2.4' }), null);
  assert.equal(bootNotes({ version: '0.2.4', lastSeenVersion: '', configExisted: false }), null);
});

test('upgrade from before lastSeenVersion existed: config.json present, notes show once', () => {
  assert.deepEqual(
    bootNotes({ version: '0.2.4', lastSeenVersion: '', configExisted: true }),
    NOTES['0.2.4'],
  );
  // once lastSeenVersion is saved, the next boot stays quiet
  assert.equal(bootNotes({ version: '0.2.4', lastSeenVersion: '0.2.4', configExisted: true }), null);
});

test('upgrade: the new version lines, once', () => {
  assert.deepEqual(bootNotes({ version: '0.2.6', lastSeenVersion: '0.2.5' }), NOTES['0.2.6']);
  assert.equal(bootNotes({ version: '0.2.6', lastSeenVersion: '0.2.6' }), null);
});

test('0.2.9 has short lines about PC actions, windows, files, callate and version', () => {
  const lines = notesFor('0.2.9');
  assert.equal(Array.isArray(lines), true);
  assert.ok(lines.length >= 2 && lines.length <= 6);
  for (const line of lines) assert.ok(line.length < 140);
  const all = lines.join(' ');
  assert.match(all, /volumen|ajustes de Windows|tema/i);
  assert.match(all, /batería|disco|RAM|IP/i);
  assert.match(all, /Recortá la pantalla|recorte/i);
  assert.match(all, /ventanas|izquierda|derecha/i);
  assert.match(all, /archivos|Explorador/i);
  assert.match(all, /Callate/i);
  assert.match(all, /versión|chat|Ajustes/i);
});

test('0.2.10 has 3–4 short lines about the light voice install, the voice lock and the laugh', () => {
  const lines = notesFor('0.2.10');
  assert.equal(Array.isArray(lines), true);
  assert.ok(lines.length >= 3 && lines.length <= 4);
  for (const line of lines) assert.ok(line.length < 120);
  const all = lines.join(' ');
  assert.match(all, /voz|OmniVoice/i);
  assert.match(all, /risa|ja, ja, ja/i);
});

test('0.2.11 has 4–5 short lines about games, city field, desktop shortcut and Salir', () => {
  const lines = notesFor('0.2.11');
  assert.equal(Array.isArray(lines), true);
  assert.ok(lines.length >= 4 && lines.length <= 5);
  for (const line of lines) assert.ok(line.length < 120);
  const all = lines.join(' ');
  assert.match(all, /juegos|Minecraft/i);
  assert.match(all, /ciudad/i);
  assert.match(all, /acceso directo|escritorio/i);
  assert.match(all, /Salir|modelo local/i);
});

test('0.2.12 has short lines about false games, No molestar, Oído and vague music', () => {
  const lines = notesFor('0.2.12');
  assert.equal(Array.isArray(lines), true);
  assert.ok(lines.length >= 4 && lines.length <= 5);
  for (const line of lines) assert.ok(line.length < 120);
  const all = lines.join(' ');
  assert.match(all, /Discord|Spotify/i);
  assert.match(all, /No molestar/i);
  assert.match(all, /O[ií]do/i);
  assert.match(all, /m[uú]sica|canci[oó]n/i);
});

test('0.3.1 has short lines about Calendar, abilities, quick searches and Ajustes RAM', () => {
  const lines = notesFor('0.3.1');
  assert.equal(Array.isArray(lines), true);
  assert.ok(lines.length >= 4 && lines.length <= 6);
  for (const line of lines) assert.ok(line.length < 140);
  const all = lines.join(' ');
  assert.match(all, /calendario|Google Calendar/i);
  assert.match(all, /sin login|sin API|navegador/i);
  assert.match(all, /sabés hacer|sabes hacer/i);
  assert.match(all, /buscame|b[uú]squeda/i);
  assert.match(all, /Ajustes|memoria/i);
});

test('upgrade from 0.3.0 shows the 0.3.1 notes once', () => {
  assert.deepEqual(bootNotes({ version: '0.3.1', lastSeenVersion: '0.3.0' }), NOTES['0.3.1']);
  assert.equal(bootNotes({ version: '0.3.1', lastSeenVersion: '0.3.1' }), null);
});

test('0.3.0 has 5–6 short lines about profile, voice, games, music and screen', () => {
  const lines = notesFor('0.3.0');
  assert.equal(Array.isArray(lines), true);
  assert.ok(lines.length >= 5 && lines.length <= 6);
  for (const line of lines) assert.ok(line.length < 140);
  const all = lines.join(' ');
  assert.match(all, /[Pp]erfil|GPU|VRAM/);
  assert.match(all, /voz|Kokoro|primera frase/i);
  assert.match(all, /No molestar|Comentar/i);
  assert.match(all, /YouTube Music|Spotify/i);
  assert.match(all, /pantalla|recorte|Suscr[ií]bete/i);
});

test('upgrade from 0.2.12 shows the 0.3.0 notes once', () => {
  assert.deepEqual(bootNotes({ version: '0.3.0', lastSeenVersion: '0.2.12' }), NOTES['0.3.0']);
  assert.equal(bootNotes({ version: '0.3.0', lastSeenVersion: '0.3.0' }), null);
});

test('upgrade from 0.2.8 shows the 0.2.9 notes once', () => {
  assert.deepEqual(bootNotes({ version: '0.2.9', lastSeenVersion: '0.2.8' }), NOTES['0.2.9']);
  assert.equal(bootNotes({ version: '0.2.9', lastSeenVersion: '0.2.9' }), null);
});

test('upgrade from 0.2.10 shows the 0.2.11 notes once', () => {
  assert.deepEqual(bootNotes({ version: '0.2.11', lastSeenVersion: '0.2.10' }), NOTES['0.2.11']);
  assert.equal(bootNotes({ version: '0.2.11', lastSeenVersion: '0.2.11' }), null);
});

test('upgrade from 0.2.11 shows the 0.2.12 notes once', () => {
  assert.deepEqual(bootNotes({ version: '0.2.12', lastSeenVersion: '0.2.11' }), NOTES['0.2.12']);
  assert.equal(bootNotes({ version: '0.2.12', lastSeenVersion: '0.2.12' }), null);
});

test('an upgrade to a version without notes says nothing', () => {
  assert.equal(bootNotes({ version: '0.2.3', lastSeenVersion: '0.2.2' }), null);
});

test('"¿qué hay de nuevo?" is recognized, also with the wake word', () => {
  for (const text of [
    '¿qué hay de nuevo?',
    'que hay de nuevo',
    'Capri, ¿qué hay de nuevo en esta versión?',
    'novedades',
    'qué cambió',
    'qué trae la actualización',
  ]) {
    assert.equal(isWhatsNewCommand(text), true, text);
  }
  for (const text of ['nada nuevo', 'qué hora es', 'pon música', 'qué hay de comer']) {
    assert.equal(isWhatsNewCommand(text), false, text);
  }
});

test('0.4.0 has 4–6 short lines: update, quick actions, PC awareness, skills, idle sleep and Ajustes', () => {
  const lines = notesFor('0.4.0');
  assert.equal(Array.isArray(lines), true);
  assert.ok(lines.length >= 4 && lines.length <= 6, String(lines.length));
  for (const line of lines) assert.ok(line.length < 120, line);
  const all = lines.join(' ');
  assert.match(all, /clic|SHA/i);
  assert.match(all, /lenta|internet|liberar/i);
  assert.match(all, /auriculares|cargador|bater[ií]a/i);
  assert.match(all, /habilidad/i);
  assert.match(all, /micr[óo]fono/i);
  assert.match(all, /Ctrl\+F/);
});

test('coming from 0.3.1 shows the 0.4.0 notes once; the same version says nothing', () => {
  assert.deepEqual(bootNotes({ version: '0.4.0', lastSeenVersion: '0.3.1' }), notesFor('0.4.0'));
  assert.equal(bootNotes({ version: '0.4.0', lastSeenVersion: '0.4.0' }), null);
});

test('0.4.1 has 3–4 short lines about voice TLS, triton-free OmniVoice and idle RAM', () => {
  const lines = notesFor('0.4.1');
  assert.equal(Array.isArray(lines), true);
  assert.ok(lines.length >= 3 && lines.length <= 4, String(lines.length));
  for (const line of lines) assert.ok(line.length < 140, line);
  const all = lines.join(' ');
  assert.match(all, /antivirus|proxy|certificado|Reintentar|descargando/i);
  assert.match(all, /triton/i);
  assert.match(all, /RAM|torch/i);
});

test('coming from 0.4.0 shows the 0.4.1 notes once; the same version says nothing', () => {
  assert.deepEqual(bootNotes({ version: '0.4.1', lastSeenVersion: '0.4.0' }), notesFor('0.4.1'));
  assert.equal(bootNotes({ version: '0.4.1', lastSeenVersion: '0.4.1' }), null);
});
