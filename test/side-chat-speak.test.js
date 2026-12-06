'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sideChatSpeakLine, CODE_LINE, MAX_LEN } = require('../src/main/side-chat-speak');

test('side chat speak: plain short text', () => {
  assert.equal(sideChatSpeakLine('Hola, todo bien.'), 'Hola, todo bien.');
});

test('side chat speak: long text truncates to first sentence within cap', () => {
  const long = 'Primera oración que cuenta. Segunda oración que no debería entrar en la voz.';
  const line = sideChatSpeakLine(long);
  assert.equal(line, 'Primera oración que cuenta.');
});

test('side chat speak: first sentence over max is truncated', () => {
  const chunk = 'palabra '.repeat(30).trim();
  const line = sideChatSpeakLine(`${chunk}. Otra.`);
  assert.ok(line.length <= MAX_LEN, `len=${line.length}`);
  assert.ok(!line.includes('Otra'));
});

test('side chat speak: fenced code yields code line', () => {
  const reply = '```js\nconst x = 1;\nconsole.log(x);\n```';
  assert.equal(sideChatSpeakLine(reply), CODE_LINE);
});

test('side chat speak: mixed text and code speaks prose not code', () => {
  const reply = 'Acá va el ejemplo.\n```python\nprint("hola")\n```';
  assert.equal(sideChatSpeakLine(reply), 'Acá va el ejemplo.');
});