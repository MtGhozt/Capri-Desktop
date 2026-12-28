'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHealthBreaks, ACTIVE_MS, SNOOZE_MS, IDLE_RESET_S } = require('../src/main/health-breaks');
const { UI } = require('../src/main/ui-labels');

function harness(overrides = {}) {
  let t = 0;
  let idle = 0;
  let lang = 'es';
  let on = true;
  let visible = true;
  let game = false;
  const sent = [];
  const hb = createHealthBreaks({
    now: () => t,
    getIdleTime: () => idle,
    sendCommand: (name, payload) => sent.push({ name, payload }),
    enabled: () => on,
    visible: () => visible,
    gameActive: () => game,
    lang: () => lang,
    ...overrides,
  });
  hb.tick(); // prime lastAt
  return {
    hb,
    sent,
    advance(ms) { t += ms; },
    setIdle(s) { idle = s; },
    setLang(next) { lang = next; },
    setOn(next) { on = next; },
    setVisible(next) { visible = next; },
    setGame(next) { game = next; },
  };
}

test('2 h continuous active fires ES and EN message and labels', () => {
  const es = harness();
  es.advance(ACTIVE_MS);
  assert.equal(es.hb.tick().fired, true);
  assert.equal(es.sent.length, 1);
  assert.equal(es.sent[0].name, 'health-break');
  assert.equal(es.sent[0].payload.text, UI.es.offers.healthAsk);
  assert.equal(es.sent[0].payload.done, 'Listo');
  assert.equal(es.sent[0].payload.later, 'Más tarde (30 min)');
  es.advance(60_000);
  es.hb.tick();
  assert.equal(es.sent.length, 1); // pending: no second bubble

  const en = harness();
  en.setLang('en');
  en.advance(ACTIVE_MS);
  assert.equal(en.hb.tick().fired, true);
  assert.equal(en.sent[0].payload.text, UI.en.offers.healthAsk);
  assert.equal(en.sent[0].payload.done, 'Done');
  assert.equal(en.sent[0].payload.later, 'Later (30 min)');
});

test('idle of 5 minutes (300 s) resets the active counter', () => {
  const h = harness();
  h.advance(ACTIVE_MS - 60_000);
  h.hb.tick();
  assert.equal(h.sent.length, 0);
  h.setIdle(IDLE_RESET_S);
  h.hb.tick();
  h.setIdle(0);
  h.advance(ACTIVE_MS - 1);
  h.hb.tick();
  assert.equal(h.sent.length, 0);
  h.advance(1);
  assert.equal(h.hb.tick().fired, true);
});

test('Later snoozes 30 min; Done resets the active counter', () => {
  const h = harness();
  h.advance(ACTIVE_MS);
  h.hb.tick();
  assert.equal(h.sent.length, 1);
  h.hb.answer('later');
  h.advance(SNOOZE_MS - 1);
  h.hb.tick();
  assert.equal(h.sent.length, 1);
  h.advance(1);
  assert.equal(h.hb.tick().fired, true);
  assert.equal(h.sent.length, 2);

  h.hb.answer('done');
  h.advance(ACTIVE_MS - 1);
  h.hb.tick();
  assert.equal(h.sent.length, 2);
  h.advance(1);
  assert.equal(h.hb.tick().fired, true);
  assert.equal(h.sent.length, 3);
});

test('gameMode, hidden, and disabled toggle suppress the bubble', () => {
  const game = harness();
  game.setGame(true);
  game.advance(ACTIVE_MS);
  game.hb.tick();
  assert.equal(game.sent.length, 0);

  const hidden = harness();
  hidden.setVisible(false);
  hidden.advance(ACTIVE_MS);
  hidden.hb.tick();
  assert.equal(hidden.sent.length, 0);

  const off = harness();
  off.setOn(false);
  off.advance(ACTIVE_MS);
  off.hb.tick();
  assert.equal(off.sent.length, 0);
});
