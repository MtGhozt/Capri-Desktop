'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const load = () => import('../src/renderer/js/message-status.js');

test('machine states map to message-box badges per lang', async () => {
  const { messageBadge } = await load();
  assert.equal(messageBadge('ONLINE', 'es'), 'EN ESPERA');
  assert.equal(messageBadge('LISTENING', 'es'), 'ESCUCHANDO');
  assert.equal(messageBadge('ONLINE', 'en'), 'STANDBY');
  assert.equal(messageBadge('LISTENING', 'en'), 'LISTENING');
  assert.equal(messageBadge('DORMANT', 'en'), 'ASLEEP');
  assert.equal(messageBadge('nope', 'es'), 'EN ESPERA');
});