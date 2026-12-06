'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isOpenChatCommand } = require('../src/main/open-chat-command');

test('open side-chat phrases', () => {
  for (const said of [
    'abrí el chat',
    'abrime el chat',
    'ábreme el chat',
    'abre el chat',
    'abrir el chat',
    'Hey Capri, abrí el chat',
  ]) {
    assert.equal(isOpenChatCommand(said), true, said);
  }
});

test('open side-chat does not match apps or other abrir lines', () => {
  for (const said of [
    'abrí Discord',
    'abrí bluetooth',
    'abrí el reproductor',
    'abrí el micrófono',
    'abrí la ventana',
    'abrí el segundo',
  ]) {
    assert.equal(isOpenChatCommand(said), false, said);
  }
});