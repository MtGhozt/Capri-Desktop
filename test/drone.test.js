'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = () => import('../src/renderer/js/drone.js');

test('drone draws only when its animation frame changes', async () => {
  const { createDrone } = await load();
  const calls = [];
  const ctx = { clearRect: () => calls.push('clear'), save() {}, restore() {}, translate() {}, rotate() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, ellipse() {}, fill() {}, stroke() {},
    fillStyle: '', strokeStyle: '', lineWidth: 0, shadowBlur: 0, shadowColor: '' };
  const canvas = { width: 0, height: 0, style: {}, getContext: () => ctx };
  const drone = createDrone(canvas, { reducedMotion: true });
  drone.update(0, { x: 10, y: 10 });
  drone.update(1, { x: 10, y: 10 });
  assert.equal(calls.filter((item) => item === 'clear').length, 1);
});

test('drone can be shown and hidden without owning game mode', async () => {
  const { createDrone } = await load();
  const canvas = { width: 0, height: 0, style: {}, getContext: () => ({}) };
  const drone = createDrone(canvas);
  drone.show();
  assert.equal(canvas.hidden, false);
  drone.hide();
  await new Promise((resolve) => setTimeout(resolve, 190));
  assert.equal(canvas.hidden, true);
});

