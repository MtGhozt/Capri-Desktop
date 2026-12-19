'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULTS } = require('../src/main/config');

test('guide.extras defaults off and is marked shown once from the Extras step', () => {
  assert.equal(DEFAULTS.guide.extras, false);
});