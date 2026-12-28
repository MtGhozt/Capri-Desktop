'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { classify } = require('../src/main/direct-match');
const { parseReminderCommand } = require('../src/main/reminders');
const {
  parseMemoryCommand, rememberFact, forgetFact, recallFacts, runMemoryCommand, memoryReply,
} = require('../src/main/memory-command');

const HEADER = '# Memoria de Capri\n# No pongas contraseñas.\n';

function tmpFile(text = HEADER) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'capri-mem-')), 'memory.md');
  fs.writeFileSync(file, text, 'utf8');
  return file;
}

test('parses remember phrases in Spanish and English', () => {
  assert.deepEqual(parseMemoryCommand('acordate de que me gusta el café'), { action: 'remember', fact: 'me gusta el café' });
  assert.deepEqual(parseMemoryCommand('recuerda que soy vegetariano'), { action: 'remember', fact: 'soy vegetariano' });
  assert.deepEqual(parseMemoryCommand('recordá que trabajo de noche'), { action: 'remember', fact: 'trabajo de noche' });
  assert.deepEqual(parseMemoryCommand('remember that I like tea'), { action: 'remember', fact: 'I like tea' });
  assert.deepEqual(parseMemoryCommand('remember my name is Matias'), { action: 'remember', fact: 'my name is Matias' });
});

test('remember trims, dedupes exact and case-insensitive, and respects the size cap', () => {
  const first = rememberFact(HEADER, '  Me gusta el café  ');
  assert.equal(first.ok, true);
  assert.match(first.text, /Me gusta el café/);
  const exact = rememberFact(first.text, 'Me gusta el café');
  assert.equal(exact.duplicate, true);
  const folded = rememberFact(first.text, 'me gusta el café');
  assert.equal(folded.duplicate, true);
  const full = rememberFact(HEADER, 'dato largo', { maxChars: HEADER.length + 2 });
  assert.equal(full.ok, false);
  assert.equal(full.reason, 'full');
  assert.equal(full.text, HEADER);
});

test('forget removes matching lines or reports no match, ES and EN', () => {
  const stored = `${HEADER}me gusta el café\nI like tea\n`;
  const hitEs = forgetFact(stored, 'café');
  assert.deepEqual(hitEs.removed, ['me gusta el café']);
  assert.equal(hitEs.text.includes('café'), false);
  const miss = forgetFact(stored, 'pizza');
  assert.equal(miss.ok, false);
  assert.deepEqual(miss.removed, []);
  const hitEn = forgetFact(stored, 'I like tea');
  assert.deepEqual(hitEn.removed, ['I like tea']);
  assert.deepEqual(parseMemoryCommand('olvidate de el café'), { action: 'forget', fact: 'el café' });
  assert.deepEqual(parseMemoryCommand('olvida que soy vegetariano'), { action: 'forget', fact: 'soy vegetariano' });
  assert.deepEqual(parseMemoryCommand('forget that I like tea'), { action: 'forget', fact: 'I like tea' });
  assert.deepEqual(parseMemoryCommand('forget pizza'), { action: 'forget', fact: 'pizza' });
});

test('recall is empty or lists saved facts, ES and EN replies', () => {
  assert.deepEqual(recallFacts(HEADER), []);
  assert.deepEqual(recallFacts(`${HEADER}me gusta el café\n`), ['me gusta el café']);
  assert.deepEqual(parseMemoryCommand('¿qué recordás de mí?'), { action: 'recall' });
  assert.deepEqual(parseMemoryCommand('¿qué sabes de mí?'), { action: 'recall' });
  assert.deepEqual(parseMemoryCommand('what do you remember about me?'), { action: 'recall' });
  assert.match(memoryReply({ action: 'recall', facts: [] }, 'es'), /nada anotado/);
  assert.match(memoryReply({ action: 'recall', facts: [] }, 'en'), /anything saved/);
  assert.match(memoryReply({ action: 'recall', facts: ['me gusta el café'] }, 'es'), /café/);
  assert.match(memoryReply({ action: 'recall', facts: ['I like tea'] }, 'en'), /tea/);
});

test('runMemoryCommand writes remember/forget on disk', () => {
  const file = tmpFile();
  const saved = runMemoryCommand({ action: 'remember', fact: 'trabajo de noche' }, { path: file });
  assert.equal(saved.wrote, true);
  assert.match(fs.readFileSync(file, 'utf8'), /trabajo de noche/);
  const gone = runMemoryCommand({ action: 'forget', fact: 'noche' }, { path: file });
  assert.equal(gone.wrote, true);
  assert.equal(fs.readFileSync(file, 'utf8').includes('noche'), false);
});

test('memory phrases do not hijack reminders, conversation wipe, or normal chat', () => {
  assert.equal(classify('recordá en 5 minutos'), 'reminder');
  assert.equal(classify('recuerdame en 5 minutos'), 'reminder');
  assert.equal(classify('remind me in 5 minutes'), 'reminder');
  assert.equal(Boolean(parseReminderCommand('recordá que trabajo de noche')), false);
  assert.equal(classify('recordá que trabajo de noche'), 'memory');
  assert.equal(classify('acordate de que me gusta el café'), 'memory');
  assert.equal(classify('remember that I like tea'), 'memory');
  assert.equal(classify('olvidate de todo'), 'forget');
  assert.equal(classify('forget the conversation'), 'forget');
  assert.equal(classify('qué sabés hacer'), 'abilities');
  assert.equal(classify('qué recordatorios tengo'), 'reminder');
  assert.equal(classify('hola, cómo estás'), 'llm');
  assert.equal(parseMemoryCommand('remind me to drink water'), null);
  assert.equal(parseMemoryCommand('remember to buy milk'), null);
});
