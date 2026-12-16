'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { POOLS: ES } = require('../src/main/lines-es');
const { POOLS: EN } = require('../src/main/lines-en');

function placeholders(line) {
  const keys = [];
  String(line).replace(/\{(\w+)\}/g, (_, key) => {
    keys.push(key);
    return '';
  });
  return keys.join(',');
}

test('English and Spanish line pools share keys and placeholders', () => {
  assert.deepEqual(Object.keys(EN).sort(), Object.keys(ES).sort());
  for (const kind of Object.keys(ES)) {
    assert.equal(EN[kind].length, ES[kind].length, `${kind} line count`);
    for (let i = 0; i < ES[kind].length; i += 1) {
      assert.equal(
        placeholders(EN[kind][i]),
        placeholders(ES[kind][i]),
        `${kind}[${i}]`,
      );
    }
  }
});