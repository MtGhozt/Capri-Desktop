'use strict';

// "¿Qué sabés hacer?": a short spoken summary, no model. Each line is kept only while the
// command behind it still parses, so the list cannot drift from what she actually does.

const { normalizeCommandText } = require('./command-text');
const { parseReminderCommand } = require('./reminders');
const { parseMusicCommand } = require('./music-command');
const { parsePcCommand } = require('./pc-actions');
const { parseQuickSearch } = require('./quick-search');
const { parseQuickCommand } = require('./quick-command');

const ABILITIES_RE = /^(?:(?:que sabes|que podes) hacer(?: .*)?|en que me ayudas|ayuda|what can you do(?: .*)?|help)$/;

// [es, en, still-parses check, skill key]: a skill that is off (config.skills) drops its line.
const CAPABILITIES = [
  ['Anoto recordatorios y los paso a Google Calendar.', 'I save reminders and send them to Google Calendar.', () => Boolean(parseReminderCommand('recordame en 5 minutos')), 'reminders'],
  ['Controlo la música en Spotify, YouTube Music y Namida.', 'I control music on Spotify, YouTube Music, and Namida.', () => parseMusicCommand('pon música')?.action === 'start', 'music'],
  ['Hago cosas en la PC: volumen, tema, ventanas, archivos, diagnóstico y limpieza.', 'I do PC things: volume, theme, windows, files, diagnostics, and cleanup.', () => parsePcCommand('subí el volumen')?.kind === 'volume' && parseQuickCommand('liberá espacio')?.kind === 'cleanup', 'pcActions'],
  ['Te busco en Google o Spotify: «buscame X en Google».', 'I search Google or Spotify: "search X on Google".', () => Boolean(parseQuickSearch('buscame pizza en google')), 'quickSearch'],
  ['Te aviso si conectás auriculares, el cargador o la batería anda baja.', 'I tell you if headphones, the charger, or a low battery show up.', () => typeof require('./pc-sense').createPcSense === 'function', 'pcSense'],
  ['En juegos me pongo en No molestar.', 'In games I switch to Do not disturb.', () => typeof require('./game-mode').createGameMode === 'function'],
];

const isAbilitiesCommand = (text) => ABILITIES_RE.test(normalizeCommandText(text));

function abilitiesLines(skills, lang = 'es') {
  const en = lang === 'en';
  return CAPABILITIES
    .filter((row) => (!row[3] || skills?.[row[3]] !== false) && row[2]())
    .map((row) => (en ? row[1] : row[0]));
}

module.exports = { isAbilitiesCommand, abilitiesLines };
