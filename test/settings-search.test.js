'use strict';

// Ctrl+F in Ajustes: which sections / rows stay visible for a typed text (all tabs at once).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeQuery, searchVisibility, searchKeyStep, applySearch } = require('../src/renderer/js/menu/search.js');

const items = [
  { section: true, text: 'OÍDO Y VOZ' },
  { text: 'Probar micrófono' },
  { text: 'Sensibilidad' },
  { section: true, text: 'COMPORTAMIENTO' },
  { text: 'Tu nombre' },
  { text: 'Música' },
  { section: true, text: 'SALIR' },
  { text: 'Salir' },
];

test('normalizeQuery ignores case, accents and outer spaces', () => {
  assert.equal(normalizeQuery('  MicRÓfono '), 'microfono');
  assert.equal(normalizeQuery(null), '');
});

test('an empty query filters nothing (the tab view stays)', () => {
  assert.equal(searchVisibility(items, ''), null);
  assert.equal(searchVisibility(items, '   '), null);
});

test('rows match by text without accents, and keep only their own section heading', () => {
  assert.deepEqual(searchVisibility(items, 'microfono'), [true, true, false, false, false, false, false, false]);
  assert.deepEqual(searchVisibility(items, 'MUSICA'), [false, false, false, true, false, true, false, false]);
});

test('a section title that matches shows the whole section', () => {
  assert.deepEqual(searchVisibility(items, 'comportamiento'), [false, false, false, true, true, true, false, false]);
});

test('nothing matches: everything hidden', () => {
  assert.ok(searchVisibility(items, 'zzz').every((v) => v === false));
});

test('Esc clears an active search and otherwise passes through to close Ajustes', () => {
  assert.equal(searchKeyStep('Escape', 'mic'), 'clear');
  assert.equal(searchKeyStep('Escape', ''), null);
  assert.equal(searchKeyStep('a', 'mic'), null);
});

test('applySearch hides rows of the body and reports whether it handled the filter', () => {
  const mk = (section, text) => ({ classList: { contains: () => section }, textContent: text, hidden: false });
  const body = { children: [mk(true, 'AUDIO'), mk(false, 'Volumen'), mk(false, 'Tema')] };
  assert.equal(applySearch(body, ''), false);
  assert.equal(applySearch(body, 'vol'), true);
  assert.deepEqual(body.children.map((c) => c.hidden), [false, false, true]);
});