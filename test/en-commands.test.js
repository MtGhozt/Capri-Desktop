'use strict';

// English orders hit the same direct actions as the Spanish ones. Wake word still strips.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { classify } = require('../src/main/direct-match');
const { isSttHallucination } = require('../src/main/command-text');
const { parseReminderCommand } = require('../src/main/reminders');
const { parseNameCommand } = require('../src/main/name-command');
const { parseFixCommand } = require('../src/main/fix-command');

const APPS = [
  { name: 'Discord', aliases: [], type: 'program', target: 'C:\\Discord\\Discord.exe', processes: ['Discord'] },
  { name: 'Chrome', aliases: [], type: 'program', target: 'C:\\Chrome\\chrome.exe', processes: ['chrome'] },
  { name: 'Spotify', aliases: [], type: 'link', target: 'https://open.spotify.com', processes: ['Spotify'] },
];
const opts = { apps: APPS };

const PAIRS = [
  ['abrí el chat', 'Hey Capri, open the chat', 'chat'],
  ['mirá mi pantalla', 'look at my screen', 'look'],
  ['¿por qué está lenta mi PC?', 'why is my PC slow', 'quick'],
  ['liberá espacio', 'free up space', 'quick'],
  ['recordame en 5 minutos', 'remind me in 5 minutes', 'reminder'],
  ['agregalo a mi calendario', 'add it to my calendar', 'reminder'],
  ['pon Bohemian en Spotify', 'play Bohemian on Spotify', 'music'],
  ['muteá el micrófono', 'mute the mic', 'micMute'],
  ['activá el micrófono', 'unmute the microphone', 'micUnmute'],
  ['apagá la compu', 'shut down the computer', 'system'],
  ['callate', 'stop talking', 'stopTts'],
  ['guarda eso', 'save that', 'clip'],
  ['qué sabés hacer', 'what can you do', 'abilities'],
  ['qué hay de nuevo', "what's new", 'whatsNew'],
  ['olvidá la conversación', 'forget the conversation', 'forget'],
  ['despertate', 'wake up', 'wake'],
  ['ve a dormir', 'go to sleep', 'sleep'],
  ['cierra Capri', 'close Capri', 'quit'],
  ['subí el volumen', 'turn up the volume', 'pc'],
  ['buscame pizza en Google', 'search pizza on Google', 'search'],
  ['abrí Discord', 'open Discord', 'app'],
  ['poné Discord a la izquierda', 'put Discord on the left', 'window'],
];

for (const [es, en, dest] of PAIRS) {
  test(`${JSON.stringify(en)} → ${dest} (same as Spanish)`, () => {
    assert.equal(classify(es, opts), dest, es);
    assert.equal(classify(en, opts), dest, en);
  });
}

test('English reminders, names and fixes parse', () => {
  const now = 1_000;
  const got = parseReminderCommand('set a timer for 10 minutes', { now });
  assert.equal(got.action, 'create');
  assert.equal(got.minutes, 10);
  assert.equal(parseReminderCommand('what reminders do I have').action, 'list');
  assert.equal(parseReminderCommand('cancel all reminders').all, true);
  assert.equal(parseNameCommand('call me Mati'), 'Mati');
  assert.deepEqual(parseFixCommand('when I say jarbis I mean Jarvis'), { action: 'add', heard: 'jarbis', meant: 'Jarvis' });
});

test('English YouTube outros are hallucinations; real thanks is not', () => {
  assert.equal(isSttHallucination('Thanks for watching'), true);
  assert.equal(isSttHallucination('Thanks for watching the video'), true);
  assert.equal(isSttHallucination('Please subscribe'), true);
  assert.equal(isSttHallucination('Please subscribe to the channel'), true);
  assert.equal(isSttHallucination('thanks'), false);
  assert.equal(isSttHallucination('look at my screen'), false);
});
