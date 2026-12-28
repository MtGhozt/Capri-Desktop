'use strict';

// Timers and reminders that survive a restart. A direct "timer 10 minutos" never reaches the
// model; dates like "mañana a las 8" come from her hidden [remind:<ISO>|<text>] tag. Both land in
// reminders.json next to config.json, checked every few seconds (never one huge setTimeout).

const fs = require('node:fs');
const path = require('node:path');
const { normalizeCommandText } = require('./command-text');
const { resolveTimeZone } = require('./llm');

const CHECK_MS = 15000;
const SNOOZE_MS = 10 * 60 * 1000;
const DEFAULT_NOTICE_MIN = 60; // events: warn 1 h before unless the tag says otherwise
const NUMBERS = {
  un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8,
  nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30,
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, half: 0.5,
};
const DURATION = /(\d+(?:[.,]\d+)?|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|media|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|half)\s*(minutos?|mins?|min|minutes?|horas?|hours?|hrs?|hs?|h)\b/g;
const CLOCK = /\b(?:a\s+las?\s+|las?\s+)?(\d{1,2})(?:[:.](\d{2}))?\b/;
const WORD_HOUR = {
  una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8,
  nueve: 9, diez: 10, once: 11, doce: 12,
};

function parseMinutes(text) {
  const s = String(text || '').toLowerCase();
  let minutes = 0;
  let lastEnd = 0;
  const halfAt = s.search(/\bhalf an hour\b/);
  const halfEnd = halfAt >= 0 ? halfAt + 'half an hour'.length : -1;
  DURATION.lastIndex = 0;
  let m;
  while ((m = DURATION.exec(s))) {
    // "an hour" inside "half an hour" is not 60 minutes
    if (halfAt >= 0 && m.index >= halfAt && m.index < halfEnd) continue;
    const raw = m[1];
    const n = raw === 'media' || raw === 'half' ? 0.5 : (NUMBERS[raw] ?? Number(raw.replace(',', '.')));
    if (!Number.isFinite(n)) continue;
    const unit = m[2];
    minutes += /^h/.test(unit) ? n * 60 : n;
    lastEnd = m.index + m[0].length;
  }
  // "una hora y media": the extra half hour has no unit of its own
  if (/\bhora\s+y\s+media\b/.test(s) || /\bhour and a half\b/.test(s)) minutes += 30;
  if (halfAt >= 0) {
    minutes += 30;
    if (halfEnd > lastEnd) lastEnd = halfEnd;
  }
  if (!(minutes > 0)) return null;
  const tail = String(text).slice(lastEnd).replace(/^[\s,;]+(?:para|de|que)?[\s,;]+/i, '').trim();
  return { minutes: Math.round(minutes), note: tail };
}

function durationText(minutes, lang) {
  const en = (lang || require('./speech-lang').resolvedSpeechLang()) === 'en';
  if (minutes % 60 === 0 && minutes >= 60) {
    const h = minutes / 60;
    return `${h} ${h === 1 ? (en ? 'hour' : 'hora') : (en ? 'hours' : 'horas')}`;
  }
  return `${minutes} ${minutes === 1 ? (en ? 'minute' : 'minuto') : (en ? 'minutes' : 'minutos')}`;
}

// Third part of [remind:ISO|text|60] / "|2h" / "|1h": minutes before the event. 0 = fire at ISO.
function parseNoticeMinutes(raw, { fallback = 0 } = {}) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return fallback;
  const asNum = Number(s);
  if (Number.isFinite(asNum) && asNum >= 0) return Math.round(asNum);
  const m = /^(\d+(?:[.,]\d+)?|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|media)\s*(h|hs|horas?|m|min|mins|minutos?)?$/.exec(s);
  if (!m) return fallback;
  const n = m[1] === 'media' ? 0.5 : (NUMBERS[m[1]] ?? Number(String(m[1]).replace(',', '.')));
  if (!Number.isFinite(n)) return fallback;
  const unit = m[2] || 'm';
  return Math.round(/^h/.test(unit) ? n * 60 : n);
}

function resolveFireAt(eventAt, noticeMin = 0) {
  const at = Number(eventAt);
  const notice = Math.max(0, Number(noticeMin) || 0);
  if (!Number.isFinite(at)) return null;
  return { eventAt: at, noticeMin: notice, at: at - notice * 60000 };
}

function zonedParts(ms, timeZone) {
  const zone = resolveTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date(ms));
  const get = (type) => parts.find((p) => p.type === type)?.value || '';
  return {
    zone,
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour')),
    minute: Number(get('minute')),
  };
}

// Build a UTC instant that shows as Y-M-D H:M in the given zone (DST-safe via probe).
function atZoneLocal({ year, month, day, hour, minute }, timeZone) {
  const zone = resolveTimeZone(timeZone);
  let guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  for (let i = 0; i < 3; i++) {
    const got = zonedParts(guess, zone);
    const want = Date.UTC(year, month - 1, day, hour, minute);
    const have = Date.UTC(got.year, got.month - 1, got.day, got.hour, got.minute);
    const delta = want - have;
    if (delta === 0) break;
    guess += delta;
  }
  return guess;
}

function parseClockToken(said) {
  const word = /\b(?:a\s+las?\s+|las?\s+)(una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\b/.exec(said);
  if (word) return { hour: WORD_HOUR[word[1]], minute: 0 };
  const m = CLOCK.exec(said);
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = m[2] != null ? Number(m[2]) : 0;
  if (!(hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59)) return null;
  return { hour, minute };
}

function parseMoveTarget(said, { now = Date.now(), timeZone = '', baseAt = null } = {}) {
  const base = Number.isFinite(baseAt) ? zonedParts(baseAt, timeZone) : zonedParts(now, timeZone);
  let day = base.day;
  let month = base.month;
  let year = base.year;
  let hour = base.hour;
  let minute = base.minute;
  let touched = false;

  if (/\bpasado\s+manana\b/.test(said)) {
    const t = new Date(atZoneLocal({ year, month, day, hour: 12, minute: 0 }, timeZone) + 2 * 86400000);
    const p = zonedParts(t.getTime(), timeZone);
    year = p.year; month = p.month; day = p.day;
    touched = true;
  } else if (/\bmanana\b/.test(said)) {
    const t = new Date(atZoneLocal({ year, month, day, hour: 12, minute: 0 }, timeZone) + 86400000);
    const p = zonedParts(t.getTime(), timeZone);
    year = p.year; month = p.month; day = p.day;
    touched = true;
  } else if (/\bhoy\b/.test(said)) {
    const p = zonedParts(now, timeZone);
    year = p.year; month = p.month; day = p.day;
    touched = true;
  }

  const clock = parseClockToken(said);
  if (clock) {
    hour = clock.hour;
    minute = clock.minute;
    touched = true;
  }
  if (!touched) return null;
  return atZoneLocal({ year, month, day, hour, minute }, timeZone);
}

function matchFromPart(fromPart) {
  return String(fromPart || '')
    .replace(/\b(?:el|la|los|las|mi|mis|un|una)?\s*(?:recordatorios?|temporizadores?|timers?|avisos?|alarmas?)\b/, '')
    .replace(/^\s*(?:el|la|los|las|de|del|para|que)\b\s*/g, '')
    .replace(/\bde\b\s*/g, '')
    .trim();
}

function findMatches(items, match, { now = Date.now(), timeZone = '' } = {}) {
  const fold = (text) => String(text || '')
    .normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const needle = fold(match).trim();
  const pending = items.slice().sort((a, b) => a.at - b.at);
  if (!needle) return pending.slice(0, 1);
  const clock = parseClockToken(needle) || (
    /^\d{1,2}(?::\d{2})?$/.test(needle) ? parseClockToken(`a las ${needle}`) : null
  );
  // Match the event clock when there is advance notice (eventAt), else the fire time.
  const clockAt = (item) => Number(item.eventAt) || Number(item.at);
  if (clock) {
    return pending.filter((item) => {
      const p = zonedParts(clockAt(item), timeZone);
      return p.hour === clock.hour && p.minute === clock.minute;
    });
  }
  const byText = pending.filter((item) => fold(item.text).includes(needle));
  if (byText.length) return byText;
  // "el de las 8" after stripping may leave "las 8" already handled; also try hour-only words
  const hourWord = WORD_HOUR[needle];
  if (hourWord != null) {
    return pending.filter((item) => zonedParts(clockAt(item), timeZone).hour === hourWord);
  }
  return [];
}

// The direct orders: "timer 10 minutos", "avisame en media hora", "recordame en 2 horas",
// "cancelá el recordatorio", "qué recordatorios tengo", "pasá el de las 8 a las 9".
// Anything with a real date create ("mañana a las 8") is left for the model and its [remind:...] tag.
const CALENDAR_VERB = /^(?:agrega(?:lo|la|me)?|agregar|pon(?:e|elo|ela|eme)?|poner|suma(?:lo|la)?|sumar|guarda(?:lo|la)?|guardar|add|put|save)\b/;

function parseReminderCommand(text, { now = Date.now(), timeZone = '' } = {}) {
  const said = normalizeCommandText(text);
  if (!said) return null;
  if (/^(?:que|cuales|what|which|list|show)\s+.*\b(?:recordatorios?|temporizadores?|timers?|avisos?|alarmas?|reminders?|alarms?)\b/.test(said)) {
    return { action: 'list' };
  }
  // "agregalo a mi calendario", "ponelo en Google Calendar", "agregá la reunión al calendario"
  if (CALENDAR_VERB.test(said) && /\bcalendar(?:io)?\b/.test(said)) {
    const match = matchFromPart(said
      .replace(CALENDAR_VERB, '')
      .replace(/\b(?:a|al|en|para|to|on)?\s*(?:mi\s+|el\s+|la\s+|my\s+|the\s+)?(?:google\s+)?calendar(?:io)?\b/, ''));
    return { action: 'calendar', match };
  }
  if (/^(?:cancela|cancelar|borra|borrar|elimina|eliminar|quita|quitar|cancel|delete|remove)\b.*\b(?:recordatorios?|temporizadores?|timers?|avisos?|alarmas?|reminders?|alarms?)\b/.test(said)) {
    const all = /todos|todas|\ball\b/.test(said);
    const match = all ? '' : said
      .replace(/^(?:cancela|cancelar|borra|borrar|elimina|eliminar|quita|quitar|cancel|delete|remove)\b/, '')
      .replace(/\b(?:el|la|los|las|mi|mis|un|una|the|my|a|an)?\s*(?:recordatorios?|temporizadores?|timers?|avisos?|alarmas?|reminders?|alarms?)\b/, '')
      .replace(/^\s*(?:de|del|para|que)\b\s*/, '')
      .trim();
    return { action: 'cancel', all, match };
  }
  const move = /^(?:pasa|pasar|pasame|move|mover|mov[eé]|corre|correr|cambia|cambiar|reprograma|reprogramar)\b(.+?)\s+(?:a|to)\s+(.+)$/.exec(said);
  if (move) {
    const left = move[1].trim();
    // "pasa la canción a las 9" is music → LLM; need reminder words or "el de las N"
    if (/\b(?:recordatorios?|temporizadores?|timers?|avisos?|alarmas?|reminders?|alarms?)\b/.test(left)
      || /\b(?:el|la) de las?\b/.test(left)
      || /^el de\b/.test(left)) {
      const destSaid = move[2].trim();
      const dest = parseMoveTarget(destSaid, { now, timeZone })
        || parseMoveTarget(`a ${destSaid}`, { now, timeZone });
      if (!dest) return null;
      return { action: 'move', match: matchFromPart(left), at: dest, destSaid };
    }
  }
  const m = /^(?:pon(?:e|me)?\s+|poner\s+|inicia\s+|set\s+)?(?:un\s+|una\s+|a\s+|an\s+)?(?:temporizador|timer|alarma|alarm|aviso|recordatorio|reminder|recordame|recorda|recuerdame|avisame|remind me)\b\s*(?:de\s+|en\s+|para\s+|for\s+|in\s+)?(.+)$/.exec(said);
  if (!m) return null;
  const parsed = parseMinutes(m[1]);
  if (!parsed) return null;
  return {
    action: 'create',
    at: now + parsed.minutes * 60000,
    text: parsed.note || `el timer de ${durationText(parsed.minutes)}`,
    minutes: parsed.minutes,
  };
}

// The direct parser above needs the reminder word first ("recordame en 3 minutos"). Phrasings
// like "en 3 minutos recordame X" reach the model; this notices them so a reply cannot promise a
// reminder that was never tagged, without adding a second LLM round.
function readsAsReminderRequest(text) {
  const said = normalizeCommandText(text);
  if (!said) return false;
  if (!/\b(?:recordatorios?|recordame|recorda|avisame|avisa|timer|temporizador|alarma|alarm|reminder|remind me)\b/.test(said)) return false;
  return /\b(?:en|dentro de|a las|manana|hoy|in|for)\b|\b(?:minutos?|mins?|horas?|minutes?|hours?)\b/.test(said);
}

function promisesReminder(text) {
  return /\b(?:listo|hecho|agend\w*|program\w*|te aviso|avisar[eé]|te recuerdo|recordar[eé]|qued[oó])/i
    .test(String(text || ''));
}

// "hoy a las 14:30", "mañana a las 07:00", "el miércoles 12 de noviembre a las 08:00", in the
// zone she is using ('' = this PC's).
// datetime-local value in the configured zone (not the PC's local clock).
function formatDateTimeLocal(at, timeZone = '') {
  const p = zonedParts(at, timeZone);
  if (!Number.isFinite(p.year)) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

function parseDateTimeLocal(value, timeZone = '') {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(value || '').trim());
  if (!m) return NaN;
  return atZoneLocal({
    year: Number(m[1]), month: Number(m[2]), day: Number(m[3]),
    hour: Number(m[4]), minute: Number(m[5]),
  }, timeZone);
}

function normalizeTimeFormat(value) {
  return String(value || '').toLowerCase() === '12h' ? '12h' : '24h';
}

// Google Calendar's own "new event" form, prefilled: no OAuth, no API, no tokens. Times are
// absolute ms, so the UTC stamp is the same in any cfg.timeZone (08:00 in CR is 14:00Z).
function calendarUrl(item) {
  const start = Number(item?.eventAt) || Number(item?.at);
  if (!Number.isFinite(start)) return '';
  const minutes = Number(item?.durationMin) > 0 ? Number(item.durationMin) : 15;
  const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
  return 'https://calendar.google.com/calendar/render'
    + `?action=TEMPLATE&text=${encodeURIComponent(String(item?.text || 'Recordatorio'))}`
    + `&dates=${encodeURIComponent(`${stamp(start)}/${stamp(start + minutes * 60000)}`)}`
    + `&details=${encodeURIComponent('Recordatorio creado con Capri')}`;
}

function formatWhen(at, { now = new Date(), timeZone = '', timeFormat = '24h', lang } = {}) {
  const en = (lang || require('./speech-lang').resolvedSpeechLang()) === 'en';
  const zone = resolveTimeZone(timeZone);
  const hour12 = normalizeTimeFormat(timeFormat) === '12h';
  const locale = en ? 'en-US' : 'es-CR';
  const day = (date) => new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date);
  const time = new Intl.DateTimeFormat(locale, {
    timeZone: zone, hour: '2-digit', minute: '2-digit', hour12,
  }).format(new Date(at));
  const today = day(now);
  if (day(new Date(at)) === today) return en ? `today at ${time}` : `hoy a las ${time}`;
  if (day(new Date(at)) === day(new Date(now.getTime() + 86400000))) return en ? `tomorrow at ${time}` : `mañana a las ${time}`;
  const date = new Intl.DateTimeFormat(locale, {
    timeZone: zone, weekday: 'long', day: 'numeric', month: 'long',
  }).format(new Date(at));
  return en ? `${date} at ${time}` : `${date} a las ${time}`;
}

// Bubble always; voice unless No molestar (a game owns the screen). A dead TTS never eats the bubble.
function isSnoozeable(item) {
  const id = String(item?.id || '');
  return Boolean(id) && id !== 'due' && id !== 'missed';
}

function deliverReminder({ line, noMolestar = false, speak, show } = {}) {
  const text = String(line || '').trim();
  if (!text) return { spoken: false };
  let spoken = false;
  if (!noMolestar) {
    try {
      spoken = Boolean(speak?.(text));
    } catch { /* the bubble still has to land */ }
  }
  show?.(text);
  return { spoken };
}

function createReminders({
  file, now = () => Date.now(), fire, intervalMs = CHECK_MS,
  setIntervalFn = setInterval, clearIntervalFn = clearInterval,
} = {}) {
  let items = [];
  let timer = null;
  let seq = 0;
  let missedAtBoot = 0;

  const fold = (text) => String(text || '')
    .normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

  const clean = (raw) => {
    const at = Number(raw?.at);
    const text = String(raw?.text || '').trim().slice(0, 200);
    if (!Number.isFinite(at) || !text) return null;
    const item = { id: String(raw?.id || `r${at}-${++seq}`), at, text };
    const eventAt = Number(raw?.eventAt);
    const noticeMin = Number(raw?.noticeMin);
    // Keep eventAt whenever present so an edit that recomputes `at` cannot drop it.
    if (Number.isFinite(eventAt)) item.eventAt = eventAt;
    if (Number.isFinite(noticeMin) && noticeMin > 0) item.noticeMin = noticeMin;
    // A real date/time (model tag), unlike a countdown "timer 10 minutos".
    if (raw?.fixed) item.fixed = true;
    return item;
  };

  function read() {
    try {
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      items = (Array.isArray(data) ? data : []).map(clean).filter(Boolean);
    } catch {
      items = [];
    }
    return items;
  }

  function save() {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(items, null, 2));
    } catch { /* a reminder that cannot be saved is still scheduled for this run */ }
  }

  function list() {
    return items.slice().sort((a, b) => a.at - b.at);
  }

  function add({ at, text, eventAt, noticeMin, fixed }) {
    const item = clean({
      id: `r${now()}-${++seq}`, at, text, eventAt, noticeMin, fixed,
    });
    if (!item) return null;
    // Answering her "¿te aviso…?" with "sí" re-emits the same tag: one reminder, not two.
    const same = items.find((one) => one.at === item.at && fold(one.text) === fold(item.text));
    if (same) return same;
    items = [...items, item];
    save();
    return item;
  }

  function update(id, patch = {}) {
    const target = items.find((item) => item.id === String(id || ''));
    if (!target) return null;
    const next = clean({
      ...target,
      at: patch.at != null ? patch.at : target.at,
      text: patch.text != null ? patch.text : target.text,
      eventAt: patch.eventAt != null ? patch.eventAt : target.eventAt,
      noticeMin: patch.noticeMin != null ? patch.noticeMin : target.noticeMin,
    });
    if (!next) return null;
    next.id = target.id;
    items = items.map((item) => (item.id === target.id ? next : item));
    save();
    return next;
  }

  function cancelAll() {
    const count = items.length;
    items = [];
    save();
    return count;
  }

  // The next pending one, or the first whose text mentions what he said.
  function cancelOne(match = '') {
    const needle = fold(match).trim();
    const target = needle
      ? list().find((item) => fold(item.text).includes(needle))
      : list()[0];
    if (!target) return null;
    items = items.filter((item) => item.id !== target.id);
    save();
    return target;
  }

  function remove(id) {
    const target = items.find((item) => item.id === String(id || ''));
    if (!target) return null;
    items = items.filter((item) => item.id !== target.id);
    save();
    return target;
  }

  // Re-schedule after a fired reminder was already dropped from the list (snooze).
  function snooze(snapshot, at) {
    const id = String(snapshot?.id || '');
    if (!id || items.some((one) => one.id === id)) return null;
    const item = clean({ ...snapshot, at: Number(at) });
    if (!item) return null;
    item.id = id;
    items = [...items, item];
    save();
    return item;
  }

  function matches(match, opts = {}) {
    return findMatches(list(), match, { now: now(), ...opts });
  }

  // Startup greeting needs this before start() runs too, so read the file when nothing is cached.
  function missedCount() {
    if (missedAtBoot) return missedAtBoot;
    try {
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      return (Array.isArray(data) ? data : []).filter((item) => Number(item?.at) <= now()).length;
    } catch {
      return 0;
    }
  }

  function tick() {
    const t = now();
    const due = items.filter((item) => item.at <= t);
    if (!due.length) return [];
    items = items.filter((item) => item.at > t);
    save();
    const item = due.length === 1
      ? due[0]
      : { id: 'due', at: due[0].at, text: due.map((one) => one.text).join(' · '), count: due.length };
    try { fire?.(item, { missed: false }); } catch { /* keep the scheduler alive */ }
    return due;
  }

  // Startup: pending ones stay scheduled; anything that passed while she was closed is told once,
  // grouped into a single line, and dropped.
  function start() {
    read();
    const t = now();
    const missed = items.filter((item) => item.at <= t);
    items = items.filter((item) => item.at > t);
    if (missed.length) {
      missedAtBoot = missed.length;
      save();
      const item = missed.length === 1
        ? missed[0]
        : { id: 'missed', at: missed[0].at, text: missed.map((one) => one.text).join(' · '), count: missed.length };
      try { fire?.(item, { missed: true }); } catch { /* keep the scheduler alive */ }
    }
    if (!timer && intervalMs > 0) timer = setIntervalFn(tick, intervalMs);
    return { missed: missed.length, pending: items.length };
  }

  function stop() {
    if (timer) clearIntervalFn(timer);
    timer = null;
  }

  return {
    start, stop, add, update, remove, snooze, list, cancelAll, cancelOne, matches, missedCount, tick, read,
  };
}

module.exports = {
  CHECK_MS, SNOOZE_MS, DEFAULT_NOTICE_MIN, parseReminderCommand, parseNoticeMinutes, resolveFireAt,
  parseMoveTarget, findMatches, formatWhen, normalizeTimeFormat, formatDateTimeLocal, parseDateTimeLocal,
  deliverReminder, isSnoozeable, createReminders, readsAsReminderRequest, promisesReminder, durationText, calendarUrl,
};
