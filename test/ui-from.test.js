'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

globalThis.innerWidth = 1920;
globalThis.innerHeight = 1080;

const load = () => import('../src/renderer/js/ui-from.js');

test('uiFrom prefers dormant over stale Capri head when DORMANT', async () => {
  const { uiFrom, panelAnchorFromUi } = await load();
  const capri = {
    hidden: true,
    stowed: false,
    head: () => ({ x: 120, y: 920, top: 840 }),
  };
  const dormantRect = { left: 1720, top: 870, width: 140, height: 120 };
  const ui = uiFrom({ capri, dormantRect, chip: { visible: false }, machineState: 'DORMANT' });
  assert.equal(ui.kind, 'dormant');
  const anchor = panelAnchorFromUi(ui);
  assert.ok(anchor.x > 1700, `panel x should track dormant, got ${anchor.x}`);
  assert.notEqual(anchor.x, 120, 'must not use stale capri head x');
});

test('uiFrom uses biochip when stowed and dormant is closed', async () => {
  const { uiFrom, panelAnchorFromUi } = await load();
  const capri = { hidden: false, stowed: true, head: () => ({ x: 800, y: 500, top: 420 }) };
  const chip = { visible: true, x: 26, y: 980, w: 60, h: 32 };
  const ui = uiFrom({ capri, dormantRect: null, chip, machineState: 'ONLINE' });
  assert.equal(ui.kind, 'chip');
  const anchor = panelAnchorFromUi(ui);
  assert.equal(anchor.x, 26 + 30);
});

test('fxPointFromUi matches capri head when she is on screen', async () => {
  const { uiFrom, fxPointFromUi } = await load();
  const head = { x: 500, y: 600, top: 520 };
  const ui = uiFrom({
    capri: { hidden: false, stowed: false, head: () => head },
    dormantRect: null,
    chip: { visible: true, x: 0, y: 0, w: 10, h: 10 },
    machineState: 'ONLINE',
  });
  assert.deepEqual(fxPointFromUi(ui), head);
});