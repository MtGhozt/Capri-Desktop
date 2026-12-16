'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { UI: MAIN } = require('../src/main/ui-labels');

function leafKeys(obj, prefix = '') {
  const keys = [];
  for (const [key, value] of Object.entries(obj || {})) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) keys.push(...leafKeys(value, path));
    else keys.push(path);
  }
  return keys;
}

test('main ui-labels es and en share the same keys', () => {
  assert.deepEqual(leafKeys(MAIN.en).sort(), leafKeys(MAIN.es).sort());
});

test('renderer ui-labels es and en share the same keys', async () => {
  const { UI } = await import('../src/renderer/js/ui-labels.js');
  assert.deepEqual(leafKeys(UI.en).sort(), leafKeys(UI.es).sort());
});

test('help-steps es and en share the same ids', async () => {
  const { helpSteps } = await import('../src/renderer/js/help-steps.js');
  assert.deepEqual(Object.keys(helpSteps('es')).sort(), Object.keys(helpSteps('en')).sort());
});

test('0.5.0 whats-new notes exist in both languages', () => {
  const { notesFor } = require('../src/main/whats-new');
  const es = notesFor('0.5.0', undefined, 'es');
  const en = notesFor('0.5.0', undefined, 'en');
  assert.ok(Array.isArray(es) && es.length >= 2);
  assert.ok(Array.isArray(en) && en.length >= 2);
  assert.notEqual(es.join(' '), en.join(' '));
});