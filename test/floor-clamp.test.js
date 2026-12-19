'use strict';

// Taskbar clamp, hidden dormant size, and visible:false boot sync.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

globalThis.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
globalThis.requestAnimationFrame = () => 0;
globalThis.innerWidth = 1920;
globalThis.innerHeight = 1080;

const read = (...parts) => fs.readFileSync(path.join(__dirname, '..', ...parts), 'utf8');

function stubNode(extra = {}) {
  const node = {
    hidden: false,
    offsetWidth: 0,
    offsetHeight: 0,
    style: { setProperty() {} },
    dataset: {},
    classList: { add() {}, remove() {} },
    addEventListener() {},
    querySelector: () => stubNode(),
    getBoundingClientRect: () => ({
      left: 0, top: 0, right: node.offsetWidth, bottom: node.offsetHeight,
      width: node.offsetWidth, height: node.offsetHeight,
    }),
    ...extra,
  };
  return node;
}

test('bubble clampBox stays above the taskbar floor', async () => {
  const { clampBox, boxAbove } = await import('../src/renderer/js/box-place.js');
  const view = { w: 1920, h: 1080, floor: 1040 };
  const size = { w: 420, h: 190 };
  assert.equal(clampBox({ left: 300, top: 2000 }, view, size).top, 1040 - 190 - 14);
  assert.equal(boxAbove({ x: 900, y: 1000, top: 20 }, view, size).top, 1040 - 190 - 14);
});

test('panel stays above the taskbar floor', async () => {
  const { Panel } = await import('../src/renderer/js/panel.js');
  const panelEl = stubNode({ hidden: false, offsetWidth: 220, offsetHeight: 80 });
  const tickerEl = stubNode({ hidden: true, offsetWidth: 80, offsetHeight: 20 });
  const panel = new Panel({ panel: panelEl, ticker: tickerEl, labels: {} });
  panel.setAnchor({ x: 900, y: 1020, top: 1030 }, { w: 1920, h: 1080, floor: 1040 });
  const top = Number(String(panelEl.style.transform).match(/,\s*(-?\d+)px/)[1]);
  assert.ok(top + 80 <= 1040 - 14, `panel top ${top} overlaps the taskbar`);
});

test('dormant clamps to the work-area height, not the full overlay', async () => {
  const { DormantWidget } = await import('../src/renderer/js/dormant.js');
  const canvas = stubNode({ getContext: () => ({}) });
  const el = stubNode({
    hidden: false,
    offsetWidth: 140,
    offsetHeight: 132,
    querySelector: (sel) => (String(sel).includes('star') ? canvas : stubNode()),
  });
  const widget = new DormantWidget({ el, host: { setConfig() {} } });
  widget.x = 1800;
  widget.y = 1000;
  widget.setView(1920, 1040);
  assert.ok(widget.y + 132 <= 1040 - 8, `dormant y ${widget.y} overlaps the taskbar`);
  assert.ok(widget.x + 140 <= 1920 - 8, `dormant x ${widget.x} overflows the view`);
});

test('hidden dormant does not clamp with a 0 size, then re-clamps on show', async () => {
  const { DormantWidget } = await import('../src/renderer/js/dormant.js');
  const canvas = stubNode({ getContext: () => ({}) });
  const el = stubNode({
    hidden: true,
    offsetWidth: 0,
    offsetHeight: 0,
    querySelector: (sel) => (String(sel).includes('star') ? canvas : stubNode()),
  });
  const widget = new DormantWidget({ el, host: { setConfig() {} } });
  widget.loadPos({ x: 1900, y: 1020 }, 1920, 1040);
  widget.setView(1920, 1040);
  assert.ok(widget.x <= 1920 - 104 - 8, `hidden clamp used 0 width: x=${widget.x}`);
  assert.ok(widget.y <= 1040 - 104 - 8, `hidden clamp used 0 height: y=${widget.y}`);
  el.hidden = false;
  el.offsetWidth = 160;
  el.offsetHeight = 140;
  widget.show();
  assert.ok(widget.x + 160 <= 1920 - 8, `show() left x=${widget.x} overflowing`);
  assert.ok(widget.y + 140 <= 1040 - 8, `show() left y=${widget.y} overlapping the taskbar`);
});

test('boot passes the taskbar gap into dormant and starts stowed when visible is false', () => {
  const app = read('src', 'renderer', 'js', 'app.js');
  assert.match(app, /dormant\.loadPos\([^)]*innerHeight - floorGap\)/);
  assert.match(app, /dormant\.setView\(width, height - gap\)/);
  assert.match(app, /dormant\.setView\(innerWidth, innerHeight - floorGap\)/);
  assert.match(app, /config\.visible === false[\s\S]{0,80}stowNow\(\)/);
  assert.match(app, /capri\.intro\(entrance\(\)\)/);
});

test('overlay stays shown on boot; tray toggle stows instead of hiding the window', () => {
  const overlay = read('src', 'main', 'overlay-window.js');
  assert.match(overlay, /always shown: put away/);
  assert.match(overlay, /function toggleVisible\(force\) \{[\s\S]*?sendCommand\('stow', \{ on: !visible \}\)/);
  assert.doesNotMatch(overlay, /toggleVisible[\s\S]{0,200}overlay\.hide\(/);
  assert.match(overlay, /winOp\(overlay, 'showInactive', 'did-finish-load'/);
});
