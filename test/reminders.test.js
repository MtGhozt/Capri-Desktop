'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  parseReminderCommand, formatWhen, deliverReminder, createReminders,
  readsAsReminderRequest, promisesReminder, SNOOZE_MS, isSnoozeable,
} = require('../src/main/reminders');
const { createReminderFire } = require('../src/main/reminder-fire');
const { stripReplyTags } = require('../src/main/mood-tag');

const MIN = 60000;

test('direct timer phrases become an absolute time', () => {
  const now = 1000;
  const ten = parseReminderCommand('timer 10 minutos', { now });
  assert.equal(ten.action, 'create');
  assert.equal(ten.at, now + 10 * MIN);
  assert.match(ten.text, /10 minutos/);

  const half = parseReminderCommand('avisame en media hora', { now });
  assert.equal(half.at, now + 30 * MIN);

  const two = parseReminderCommand('recordame en 2 horas', { now });
  assert.equal(two.at, now + 120 * MIN);

  const set = parseReminderCommand('ponme un temporizador de 5 minutos para el té', { now });
  assert.equal(set.at, now + 5 * MIN);
  assert.equal(set.text, 'el te');
});

test('dates and non-orders are left for the model', () => {
  assert.equal(parseReminderCommand('recordame mañana a las 8 que tengo un evento'), null);
  assert.equal(parseReminderCommand('me gusta el té'), null);
});

test('list and cancel are direct orders too', () => {
  assert.deepEqual(parseReminderCommand('qué recordatorios tengo'), { action: 'list' });
  assert.deepEqual(parseReminderCommand('cancelá el recordatorio'), {
    action: 'cancel', all: false, match: '',
  });
  assert.deepEqual(parseReminderCommand('cancelá el recordatorio de la basura'), {
    action: 'cancel', all: false, match: 'la basura',
  });
  assert.deepEqual(parseReminderCommand('cancelá todos los recordatorios'), {
    action: 'cancel', all: true, match: '',
  });
});

test('her remind tag carries the absolute time and a short text', () => {
  const parsed = stripReplyTags('[remind:2026-11-08T07:00:00-06:00|tengo un evento] Dale.');
  assert.equal(parsed.text, 'Dale.');
  assert.deepEqual(parsed.action, {
    kind: 'remind', value: 'tengo un evento', at: '2026-11-08T13:00:00.000Z',
  });
  assert.equal(stripReplyTags('[remind:mañana|algo] Nada.').action, null);
});

test('remind tag accepts advance-notice minutes before the event', () => {
  const {
    parseNoticeMinutes, resolveFireAt, DEFAULT_NOTICE_MIN,
  } = require('../src/main/reminders');
  assert.equal(parseNoticeMinutes('60'), 60);
  assert.equal(parseNoticeMinutes('2h'), 120);
  assert.equal(parseNoticeMinutes(''), 0);
  assert.equal(parseNoticeMinutes('', { fallback: DEFAULT_NOTICE_MIN }), 60);

  const eventAt = Date.parse('2026-11-08T14:00:00.000Z');
  assert.deepEqual(resolveFireAt(eventAt, 60), {
    eventAt, noticeMin: 60, at: eventAt - 60 * MIN,
  });

  const tagged = stripReplyTags('[remind:2026-11-08T08:00:00-06:00|tengo un evento|60] Ok.');
  assert.equal(tagged.action.noticeMin, 60);
  assert.equal(tagged.action.value, 'tengo un evento');
  assert.equal(tagged.action.at, '2026-11-08T14:00:00.000Z');

  const twoH = stripReplyTags('[remind:2026-11-08T08:00:00-06:00|reunion|2h] Dale.');
  assert.equal(twoH.action.noticeMin, 120);
});

test('advance-notice reminders fire before the event and keep eventAt', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-reminders-'));
  const file = path.join(dir, 'reminders.json');
  try {
    const { resolveFireAt } = require('../src/main/reminders');
    const eventAt = 1000 + 3 * 60 * MIN;
    const resolved = resolveFireAt(eventAt, 60);
    const store = createReminders({ file, now: () => 1000, intervalMs: 0 });
    const item = store.add({
      at: resolved.at, text: 'tengo un evento', eventAt, noticeMin: 60,
    });
    assert.equal(item.at, eventAt - 60 * MIN);
    assert.equal(item.eventAt, eventAt);
    assert.equal(item.noticeMin, 60);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('move and edit resolve by clock or text, and ask when ambiguous', () => {
  const {
    parseReminderCommand, parseMoveTarget, findMatches,
  } = require('../src/main/reminders');
  const now = Date.parse('2026-11-08T12:00:00.000Z');
  const zone = 'America/Costa_Rica';
  const eight = parseMoveTarget('a las 8', { now, timeZone: zone });
  const nine = parseMoveTarget('a las 9', { now, timeZone: zone });
  assert.ok(eight < nine);

  const move = parseReminderCommand('pasá el de las 8 a las 9', { now, timeZone: zone });
  assert.equal(move.action, 'move');
  assert.match(move.match, /8/);
  assert.equal(move.at, nine);

  const water = parseReminderCommand('mové el de tomar agua a mañana', { now, timeZone: zone });
  assert.equal(water.action, 'move');
  assert.match(water.match, /tomar agua/);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-reminders-'));
  const file = path.join(dir, 'reminders.json');
  try {
    const store = createReminders({ file, now: () => now, intervalMs: 0 });
    store.add({ at: eight, text: 'evento A' });
    store.add({ at: eight + 24 * 60 * MIN, text: 'evento B' });
    store.add({ at: nine, text: 'tomar agua' });
    assert.equal(findMatches(store.list(), 'las 8', { timeZone: zone }).length, 2);
    assert.equal(findMatches(store.list(), 'tomar agua', { timeZone: zone }).length, 1);

    const updated = store.update(store.list().find((item) => item.text === 'tomar agua').id, {
      at: eight,
    });
    assert.equal(updated.at, eight);
    assert.equal(store.remove(updated.id).text, 'tomar agua');
    assert.equal(store.list().length, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('findMatches uses eventAt hour when there is advance notice', () => {
  const { findMatches, resolveFireAt } = require('../src/main/reminders');
  const zone = 'America/Costa_Rica';
  // 08:00 local CR = 14:00 UTC; aviso 2h → fire 06:00 local
  const eventAt = Date.parse('2026-11-08T14:00:00.000Z');
  const resolved = resolveFireAt(eventAt, 120);
  const items = [{
    id: '1', at: resolved.at, eventAt, noticeMin: 120, text: 'tengo un evento',
  }];
  assert.equal(findMatches(items, 'las 8', { timeZone: zone }).length, 1);
  assert.equal(findMatches(items, 'las 6', { timeZone: zone }).length, 0);
});

test('moving a reminder with noticeMin keeps the offset', () => {
  const { resolveFireAt } = require('../src/main/reminders');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-reminders-'));
  const file = path.join(dir, 'reminders.json');
  try {
    const eventAt = Date.parse('2026-11-08T14:00:00.000Z');
    const first = resolveFireAt(eventAt, 60);
    const store = createReminders({ file, now: () => eventAt - 3 * 60 * MIN, intervalMs: 0 });
    const item = store.add({
      at: first.at, text: 'reunion', eventAt, noticeMin: 60,
    });
    const movedEvent = eventAt + 60 * MIN;
    const next = resolveFireAt(movedEvent, item.noticeMin);
    const done = store.update(item.id, {
      eventAt: next.eventAt, at: next.at, noticeMin: item.noticeMin,
    });
    assert.equal(done.noticeMin, 60);
    assert.equal(done.eventAt, movedEvent);
    assert.equal(done.at, movedEvent - 60 * MIN);
    // clean must not drop eventAt after the edit
    assert.equal(store.list()[0].eventAt, movedEvent);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('confirming with "sí" never saves the reminder twice', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-reminders-'));
  const file = path.join(dir, 'reminders.json');
  try {
    const store = createReminders({ file, now: () => 1000, intervalMs: 0 });
    const at = Date.parse('2026-11-08T20:00:00.000Z');
    // her [remind:…] tag on the first answer, then the same tag again after "sí"
    const first = store.add({ at, text: 'entregar un trabajo', fixed: true });
    const again = store.add({ at, text: 'Entregar un trabajo', fixed: true });
    assert.equal(store.list().length, 1);
    assert.equal(again.id, first.id);
    // the same text at another time is a real second reminder
    store.add({ at: at + 60 * MIN, text: 'entregar un trabajo', fixed: true });
    assert.equal(store.list().length, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Google Calendar link: UTC stamps, 15 min end and encoded text', () => {
  const { calendarUrl, parseDateTimeLocal } = require('../src/main/reminders');
  // 08:00 in Costa Rica is 14:00Z: the link carries UTC, whatever cfg.timeZone says
  const at = parseDateTimeLocal('2026-11-08T08:00', 'America/Costa_Rica');
  const url = calendarUrl({ at, text: 'Reunión & café' });
  assert.match(url, /^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE&text=/);
  assert.ok(url.includes(`text=${encodeURIComponent('Reunión & café')}`));
  assert.ok(url.includes(`dates=${encodeURIComponent('20261108T140000Z/20261108T141500Z')}`));
  assert.ok(url.includes(`details=${encodeURIComponent('Recordatorio creado con Capri')}`));

  // an event with advance notice uses the event clock, not the fire time
  const notice = calendarUrl({
    at: Date.parse('2026-11-08T13:00:00.000Z'),
    eventAt: Date.parse('2026-11-08T14:00:00.000Z'),
    text: 'evento',
  });
  assert.ok(notice.includes(encodeURIComponent('20261108T140000Z/')));
  assert.equal(calendarUrl({ at: NaN, text: 'x' }), '');
});

test('"agregalo a mi calendario" matches the reminder by text', () => {
  assert.deepEqual(parseReminderCommand('agregalo a mi calendario'), { action: 'calendar', match: '' });
  assert.deepEqual(parseReminderCommand('ponelo en Google Calendar'), { action: 'calendar', match: '' });
  assert.deepEqual(parseReminderCommand('agregá la reunión a mi calendario'), {
    action: 'calendar', match: 'reunion',
  });
  assert.equal(parseReminderCommand('poné música'), null);
});

test('confirmation names the resolved local time', () => {
  const now = new Date('2026-11-07T12:00:00.000Z');
  assert.equal(
    formatWhen(Date.parse('2026-11-08T13:00:00.000Z'), { now, timeZone: 'Europe/Madrid' }),
    'mañana a las 14:00',
  );
  assert.equal(
    formatWhen(Date.parse('2026-11-08T13:00:00.000Z'), { now, timeZone: 'Europe/Madrid', lang: 'en' }),
    'tomorrow at 14:00',
  );
  const twelve = formatWhen(Date.parse('2026-11-08T13:00:00.000Z'), {
    now, timeZone: 'Europe/Madrid', timeFormat: '12h',
  });
  assert.match(twelve, /mañana a las/i);
  assert.match(twelve, /2:00|14:00/i); // locale may spell 2:00 p. m.
  assert.doesNotMatch(twelve, /\b14:00\b/);
});

test('reminders survive a restart', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-reminders-'));
  const file = path.join(dir, 'reminders.json');
  try {
    const first = createReminders({ file, now: () => 1000, intervalMs: 0 });
    first.add({ at: 1000 + 10 * MIN, text: 'sacar la basura', fixed: true });
    const second = createReminders({ file, now: () => 2000, intervalMs: 0 });
    second.start();
    assert.deepEqual(second.list().map((item) => item.text), ['sacar la basura']);
    assert.equal(second.list()[0].fixed, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a reminder missed while she was closed is said once and dropped', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-reminders-'));
  const file = path.join(dir, 'reminders.json');
  try {
    createReminders({ file, now: () => 1000, intervalMs: 0 })
      .add({ at: 5000, text: 'pagar la luz' });
    const fired = [];
    const store = createReminders({
      file,
      now: () => 10000,
      intervalMs: 0,
      fire: (item, info) => fired.push({ item, ...info }),
    });
    assert.deepEqual(store.start(), { missed: 1, pending: 0 });
    assert.equal(fired.length, 1);
    assert.equal(fired[0].missed, true);
    assert.equal(fired[0].item.text, 'pagar la luz');
    assert.equal(store.list().length, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('several missed reminders are told once, grouped into one line', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-reminders-'));
  const file = path.join(dir, 'reminders.json');
  try {
    const before = createReminders({ file, now: () => 1000, intervalMs: 0 });
    before.add({ at: 4000, text: 'pagar la luz' });
    before.add({ at: 5000, text: 'sacar la basura' });
    before.add({ at: 20000, text: 'llamar al dentista' });
    const fired = [];
    const store = createReminders({
      file,
      now: () => 10000,
      intervalMs: 0,
      fire: (item, info) => fired.push({ item, ...info }),
    });
    assert.deepEqual(store.start(), { missed: 2, pending: 1 });
    assert.equal(fired.length, 1, 'one bubble, not one per reminder');
    assert.equal(fired[0].missed, true);
    assert.equal(fired[0].item.count, 2);
    assert.match(fired[0].item.text, /pagar la luz/);
    assert.match(fired[0].item.text, /sacar la basura/);
    assert.deepEqual(store.list().map((item) => item.text), ['llamar al dentista']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('missedCount sees reminders before start, so the greeting can step aside', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-reminders-'));
  const file = path.join(dir, 'reminders.json');
  try {
    createReminders({ file, now: () => 1000, intervalMs: 0 })
      .add({ at: 5000, text: 'pagar la luz' });
    const store = createReminders({ file, now: () => 10000, intervalMs: 0 });
    assert.equal(store.missedCount(), 1);
    store.start();
    const after = createReminders({ file, now: () => 20000, intervalMs: 0 });
    assert.equal(after.missedCount(), 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('cancel one removes the next pending or the one that matches', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-reminders-'));
  const file = path.join(dir, 'reminders.json');
  try {
    const store = createReminders({ file, now: () => 1000, intervalMs: 0 });
    store.add({ at: 2000, text: 'pagar la luz' });
    store.add({ at: 3000, text: 'sacar la basura' });
    assert.equal(store.cancelOne('').text, 'pagar la luz');
    assert.equal(store.cancelOne('basura').text, 'sacar la basura');
    assert.equal(store.list().length, 0);
    assert.equal(store.cancelOne(''), null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('list is ordered and cancel clears every reminder', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-reminders-'));
  const file = path.join(dir, 'reminders.json');
  try {
    const store = createReminders({ file, now: () => 1000, intervalMs: 0 });
    store.add({ at: 3000, text: 'segundo' });
    store.add({ at: 2000, text: 'primero' });
    assert.deepEqual(store.list().map((item) => item.text), ['primero', 'segundo']);
    assert.equal(store.cancelAll(), 2);
    assert.equal(store.list().length, 0);
    assert.equal(createReminders({ file, now: () => 1000, intervalMs: 0 }).start().pending, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('No molestar shows the bubble but keeps her quiet', () => {
  let spoken = 0;
  let shown = '';
  deliverReminder({
    line: 'Tu recordatorio.',
    noMolestar: true,
    speak: () => { spoken += 1; return true; },
    show: (text) => { shown = text; },
  });
  assert.equal(spoken, 0);
  assert.equal(shown, 'Tu recordatorio.');

  deliverReminder({
    line: 'Tu recordatorio.',
    noMolestar: false,
    speak: () => { spoken += 1; return true; },
    show: (text) => { shown = text; },
  });
  assert.equal(spoken, 1);
  assert.equal(shown, 'Tu recordatorio.');
});

test('a due reminder is spoken and shown once, never twice', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-reminders-'));
  const file = path.join(dir, 'reminders.json');
  try {
    let now = 1000;
    const spoken = [];
    const shown = [];
    const store = createReminders({
      file,
      now: () => now,
      intervalMs: 0,
      fire: (item) => deliverReminder({
        line: `Recordatorio: ${item.text}`,
        speak: (text) => { spoken.push(text); return 1; },
        show: (text) => { shown.push(text); },
      }),
    });
    store.add({ at: 2000, text: 'sacar la basura' });
    now = 5000;
    store.tick();
    store.tick(); // the reminder is gone: no second bubble or voice
    assert.deepEqual(spoken, ['Recordatorio: sacar la basura']);
    assert.deepEqual(shown, ['Recordatorio: sacar la basura']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('voice disabled: the reminder is shown but not spoken', () => {
  let shown = '';
  const result = deliverReminder({
    line: 'Hora del té.',
    speak: () => 0, // ttsOn() is false: speakLine returns 0
    show: (text) => { shown = text; },
  });
  assert.equal(result.spoken, false);
  assert.equal(shown, 'Hora del té.');
});

test('a TTS failure never loses the bubble or breaks the scheduler', () => {
  let shown = '';
  const result = deliverReminder({
    line: 'Tomá agua.',
    speak: () => { throw new Error('voice sidecar died'); },
    show: (text) => { shown = text; },
  });
  assert.equal(result.spoken, false);
  assert.equal(shown, 'Tomá agua.');
});

test('overdue reminders at boot are one bubble and one voice line', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-reminders-'));
  const file = path.join(dir, 'reminders.json');
  try {
    const before = createReminders({ file, now: () => 1000, intervalMs: 0 });
    before.add({ at: 4000, text: 'pagar la luz' });
    before.add({ at: 5000, text: 'sacar la basura' });
    const spoken = [];
    const shown = [];
    const store = createReminders({
      file,
      now: () => 10000,
      intervalMs: 0,
      fire: (item) => deliverReminder({
        line: `Se me pasaron ${item.count} cosas: ${item.text}`,
        speak: (text) => { spoken.push(text); return 1; },
        show: (text) => { shown.push(text); },
      }),
    });
    store.start();
    assert.equal(spoken.length, 1);
    assert.equal(shown.length, 1);
    assert.match(shown[0], /pagar la luz/);
    assert.match(shown[0], /sacar la basura/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('snooze requeues a fired reminder +10 min without duplicate ids', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-reminders-'));
  const file = path.join(dir, 'reminders.json');
  try {
    let now = 1000;
    const store = createReminders({ file, now: () => now, intervalMs: 0 });
    const saved = store.add({ at: 800, text: 'tomar agua' });
    now = 1500;
    store.tick();
    assert.equal(store.list().length, 0);
    const at = now + SNOOZE_MS;
    const one = store.snooze(saved, at);
    assert.equal(one?.id, saved.id);
    assert.equal(one?.at, at);
    assert.equal(store.list().length, 1);
    assert.equal(store.snooze(saved, at), null);
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(data.length, 1);
    assert.equal(data[0].at, at);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('isSnoozeable is false for grouped due/missed ids', () => {
  assert.equal(isSnoozeable({ id: 'r1', text: 'x' }), true);
  assert.equal(isSnoozeable({ id: 'due', text: 'a · b', count: 2 }), false);
  assert.equal(isSnoozeable({ id: 'missed', text: 'a · b', count: 2 }), false);
});

test('fired-reminder dismiss leaves the list empty; snooze reschedules once', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-reminders-'));
  const file = path.join(dir, 'reminders.json');
  try {
    let now = 1000;
    let store = null;
    let panel = null;
    panel = createReminderFire({
      sendCommand: () => {},
      getReminders: () => store,
      now: () => now,
    });
    store = createReminders({
      file,
      now: () => now,
      intervalMs: 0,
      fire: (item) => panel.deliver(item, {
        line: `Recordatorio: ${item.text}`,
        speak: () => 0,
        hold: 6000,
      }),
    });
    store.add({ at: 2000, text: 'sacar la basura' });
    now = 5000;
    store.tick();
    assert.equal(store.list().length, 0);
    panel.answer('dismiss');
    assert.equal(store.list().length, 0);
    store.add({ at: 6000, text: 'otra cosa' });
    now = 7000;
    store.tick();
    panel.answer('snooze');
    assert.equal(store.list().length, 1);
    assert.equal(store.list()[0].text, 'otra cosa');
    assert.equal(store.list()[0].at, now + SNOOZE_MS);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a reminder phrasing the direct parser misses is noticed, not silently promised', () => {
  assert.equal(parseReminderCommand('en 3 minutos recordame sacar la basura'), null);
  assert.equal(readsAsReminderRequest('en 3 minutos recordame sacar la basura'), true);
  assert.equal(readsAsReminderRequest('dentro de una hora avisame de la reunión'), true);
  assert.equal(readsAsReminderRequest('¿cómo funcionan los recordatorios?'), false);
  assert.equal(readsAsReminderRequest('abre Discord'), false);
  assert.equal(promisesReminder('Listo, te aviso en 3 minutos.'), true);
  assert.equal(promisesReminder('Los recordatorios se guardan en un archivo.'), false);
});
