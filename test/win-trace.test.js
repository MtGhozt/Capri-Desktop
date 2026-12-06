'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createWinTrace } = require('../src/main/win-trace');

test('win trace rate-limits identical lines and flags focus steal', () => {
  const lines = [];
  let now = 1000;
  const trace = createWinTrace({ log: (l) => lines.push(l), now: () => now });
  trace.call('focus', 'menu-open');
  trace.call('focus', 'menu-open'); // same line inside RATE_MS → dropped
  assert.equal(lines.length, 1);
  now = 2000;
  trace.noteForeground({ fg: 42n, selfHwnd: 42n });
  assert.match(lines.at(-1), /focus-steal/);
  trace.expectFocus('chat:wake');
  now = 2100;
  const before = lines.length;
  trace.noteForeground({ fg: 42n, selfHwnd: 42n });
  assert.equal(lines.length, before); // allowed window
});
