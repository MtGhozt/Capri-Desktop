'use strict';

// Dragging Capri onto another monitor: stay put until the cursor is 40px inside
// the new display (so the seam does not flip-flop), including a monitor left of
// the primary. Screen points become overlay-local DIPs; scaleFactor only converts
// physical pixels.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pickDragDisplay, screenToOverlayLocal } = require('../src/main/drag-display');

const primary = {
  id: 1,
  bounds: { x: 0, y: 0, width: 1920, height: 1080 },
  scaleFactor: 1,
};
const left = {
  id: 2,
  bounds: { x: -1920, y: 0, width: 1920, height: 1080 },
  scaleFactor: 1.5,
};
const right = {
  id: 3,
  bounds: { x: 1920, y: 0, width: 1536, height: 864 },
  scaleFactor: 1.25,
};
const below = {
  id: 4,
  bounds: { x: 0, y: 1080, width: 1920, height: 1080 },
  scaleFactor: 1,
};
const displays = [primary, left, right, below];

test('the seam stays on the current display until the cursor is 40px inside the next', () => {
  assert.equal(pickDragDisplay({ x: 1959, y: 400 }, displays, 1), 1);
  assert.equal(pickDragDisplay({ x: 1960, y: 400 }, displays, 1), 3);
  assert.equal(pickDragDisplay({ x: 1930, y: 400 }, displays, 3), 3);
  assert.equal(pickDragDisplay({ x: 1919, y: 400 }, displays, 3), 3);
  assert.equal(pickDragDisplay({ x: 1880, y: 400 }, displays, 3), 1);
});

test('a monitor left of the primary uses the same 40px inset', () => {
  assert.equal(pickDragDisplay({ x: -39, y: 200 }, displays, 1), 1);
  assert.equal(pickDragDisplay({ x: -40, y: 200 }, displays, 1), 2);
  assert.equal(pickDragDisplay({ x: -10, y: 200 }, displays, 2), 2);
  assert.equal(pickDragDisplay({ x: 40, y: 200 }, displays, 2), 1);
});

test('a vertical seam uses the same inset', () => {
  assert.equal(pickDragDisplay({ x: 400, y: 1119 }, displays, 1), 1);
  assert.equal(pickDragDisplay({ x: 400, y: 1120 }, displays, 1), 4);
});

test('the shared edge pixel belongs to the display that starts there and does not switch', () => {
  assert.equal(pickDragDisplay({ x: 1920, y: 100 }, displays, 1), 1);
  assert.equal(pickDragDisplay({ x: 0, y: 100 }, displays, 2), 2);
});

test('an unplugged current display is left for the existing primary fallback', () => {
  assert.equal(pickDragDisplay({ x: 2000, y: 400 }, displays, 99), 99);
  assert.equal(pickDragDisplay({ x: 100, y: 100 }, [], 1), 1);
});

test('a dip screen point keeps its delta on a scaled display', () => {
  assert.deepEqual(
    screenToOverlayLocal({ x: 1960, y: 80 }, { x: 1920, y: 0, width: 1536, height: 864 }, 1.25),
    { x: 40, y: 80 },
  );
});

test('physical pixels are converted with scaleFactor before the overlay origin', () => {
  assert.deepEqual(
    screenToOverlayLocal(
      { x: 3920, y: 160, physical: true },
      { x: 1920, y: 0, width: 1536, height: 864 },
      1.25,
    ),
    { x: 1216, y: 128 },
  );
});

test('negative overlay bounds stay in the subtraction', () => {
  assert.deepEqual(
    screenToOverlayLocal({ x: -1880, y: 10 }, { x: -1920, y: -100, width: 1920, height: 1080 }, 1.5),
    { x: 40, y: 110 },
  );
});

test('a bad scaleFactor does not rescale a dip point', () => {
  assert.deepEqual(
    screenToOverlayLocal({ x: 10, y: 20 }, { x: 0, y: 0 }, 0),
    { x: 10, y: 20 },
  );
  assert.deepEqual(
    screenToOverlayLocal({ x: 100, y: 50, physical: true }, { x: 0, y: 0 }, 0),
    { x: 100, y: 50 },
  );
});
