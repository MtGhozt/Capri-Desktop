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

// [line, still-parses check, skill key]: a skill that is off (config.skills) drops its line.
const CAPABILITIES = [
  ['Anoto recordatorios y los paso a Google Calendar.', () => Boolean(parseReminderCommand('recordame en 5 minutos')), 'reminders'],
  ['Controlo la música en Spotify, YouTube Music y Namida.', () => parseMusicCommand('pon música')?.action === 'start', 'music'],
  ['Hago cosas en la PC: volumen, tema, ventanas, archivos, diagnóstico y limpieza.', () => parsePcCommand('subí el volumen')?.kind === 'volume' && parseQuickCommand('liberá espacio')?.kind === 'cleanup', 'pcActions'],
  ['Te busco en Google o Spotify: «buscame X en Google».', () => Boolean(parseQuickSearch('buscame pizza en google')), 'quickSearch'],
  ['Te aviso si conectás auriculares, el cargador o la batería anda baja.', () => typeof require('./pc-sense').createPcSense === 'function', 'pcSense'],
  ['En juegos me pongo en No molestar.', () => typeof require('./game-mode').createGameMode === 'function'],
];

const isAbilitiesCommand = (text) => ABILITIES_RE.test(normalizeCommandText(text));

function abilitiesLines(skills) {
  return CAPABILITIES.filter(([, works, skill]) => (!skill || skills?.[skill] !== false) && works()).map(([line]) => line);
}

module.exports = { isAbilitiesCommand, abilitiesLines };
