'use strict';

// Voice/chat notes on memory.md: remember, forget, recall. Conversation wipe stays in forget-command.js.
// Reminders keep "recordá en 5 minutos" / "remind me…"; these prefixes need "que" / "that" / "my".

const fs = require('node:fs');
const { stripWakeWord, normalizeCommandText } = require('./command-text');
const { isForgetCommand } = require('./forget-command');
const { say } = require('./speech-lang');

// No prior file cap: keep the prompt notes from growing without bound.
const MEMORY_MAX_CHARS = 4000;

const RECALL = new Set([
  'que recordas de mi',
  'que recuerdas de mi',
  'que sabes de mi',
  'what do you remember about me',
  'what do you know about me',
]);

const REMEMBER = [
  ['acordate', 'de', 'que'],
  ['acordate', 'que'],
  ['acuerdate', 'de', 'que'],
  ['acuerdate', 'que'],
  ['recuerda', 'que'],
  ['recorda', 'que'],
  ['remember', 'that'],
  ['remember', 'my'],
];

const FORGET = [
  ['olvidate', 'de', 'que'],
  ['olvidate', 'de'],
  ['olvidate', 'que'],
  ['olvida', 'que'],
  ['olvida'],
  ['forget', 'that'],
  ['forget'],
];

const foldWord = (w) => String(w || '')
  .normalize('NFD')
  .replace(/\p{M}/gu, '')
  .toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, '');

function cleanFact(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

function afterPrefix(text, prefixes) {
  const raw = stripWakeWord(String(text || '')).replace(/^[¿¡]+/, '').trim();
  const words = raw.split(/\s+/).filter(Boolean);
  for (const prefix of prefixes) {
    if (words.length <= prefix.length) continue;
    if (!prefix.every((part, i) => foldWord(words[i]) === part)) continue;
    const fact = cleanFact(words.slice(prefix.length).join(' ').replace(/^[,:;]+/, '').replace(/[¿?¡!.,;:]+$/g, ''));
    if (fact) return fact;
  }
  return null;
}

function parseMemoryCommand(text) {
  if (isForgetCommand(text)) return null;
  const said = normalizeCommandText(text);
  if (!said) return null;
  if (RECALL.has(said)) return { action: 'recall' };
  const remembered = afterPrefix(text, REMEMBER);
  if (remembered) {
    const fact = /^remember\s+my\b/i.test(stripWakeWord(String(text || '')).trim())
      ? cleanFact(`my ${remembered}`)
      : remembered;
    return { action: 'remember', fact };
  }
  const forgotten = afterPrefix(text, FORGET);
  if (forgotten) return { action: 'forget', fact: forgotten };
  return null;
}

function factLines(text) {
  return String(text || '').split(/\r?\n/).filter((line) => line.trim() && !/^\s*#/.test(line));
}

function sameFact(a, b) {
  return cleanFact(a).toLowerCase() === cleanFact(b).toLowerCase();
}

function readMemoryFile(file, io = fs) {
  try { return io.readFileSync(file, 'utf8'); } catch { return ''; }
}

function writeMemoryFile(file, text, io = fs) {
  io.writeFileSync(file, text, 'utf8');
}

function rememberFact(fileText, fact, { maxChars = MEMORY_MAX_CHARS } = {}) {
  const note = cleanFact(fact);
  if (!note) return { ok: false, reason: 'empty', text: fileText };
  const lines = factLines(fileText);
  if (lines.some((line) => sameFact(line, note))) {
    return { ok: true, duplicate: true, fact: note, text: fileText };
  }
  const base = String(fileText || '').replace(/\s*$/, '');
  const next = `${base}${base ? '\n' : ''}${note}\n`;
  if (next.length > maxChars) return { ok: false, reason: 'full', fact: note, text: fileText };
  return { ok: true, fact: note, text: next };
}

function forgetFact(fileText, query) {
  const needle = cleanFact(query).toLowerCase();
  if (!needle) return { ok: false, removed: [], text: fileText };
  const removed = [];
  const kept = String(fileText || '').split(/\r?\n/).filter((line) => {
    if (!line.trim() || /^\s*#/.test(line)) return true;
    const hit = cleanFact(line).toLowerCase() === needle || cleanFact(line).toLowerCase().includes(needle);
    if (hit) removed.push(cleanFact(line));
    return !hit;
  });
  const text = kept.join('\n').replace(/\n*$/, '\n');
  return { ok: removed.length > 0, removed, text };
}

function recallFacts(fileText) {
  return factLines(fileText).map(cleanFact);
}

function resolveMemoryPath(explicit) {
  if (explicit) return explicit;
  try {
    const { app } = require('electron');
    return require('./user-files').userPath(app.getPath('userData'), 'memory');
  } catch {
    return '';
  }
}

function runMemoryCommand(order, { path: file, io = fs, maxChars = MEMORY_MAX_CHARS } = {}) {
  const target = resolveMemoryPath(file);
  if (!order || !target) return { ok: false, action: order?.action, reason: 'nopath' };
  const current = readMemoryFile(target, io);
  if (order.action === 'recall') {
    return { ok: true, action: 'recall', facts: recallFacts(current), wrote: false };
  }
  if (order.action === 'remember') {
    const result = rememberFact(current, order.fact, { maxChars });
    if (result.ok && !result.duplicate) writeMemoryFile(target, result.text, io);
    return { ...result, action: 'remember', wrote: Boolean(result.ok && !result.duplicate) };
  }
  if (order.action === 'forget') {
    const result = forgetFact(current, order.fact);
    if (result.removed.length) writeMemoryFile(target, result.text, io);
    return { ...result, action: 'forget', wrote: result.removed.length > 0 };
  }
  return { ok: false, action: order.action, wrote: false };
}

function memoryReply(result, lang) {
  const action = result?.action;
  if (action === 'recall') {
    const facts = result.facts || [];
    if (!facts.length) return say('Todavía no tengo nada anotado sobre vos.', "I don't have anything saved about you yet.", lang);
    return say(`Esto es lo que tengo anotado: ${facts.join('. ')}`, `This is what I have saved: ${facts.join('. ')}`, lang);
  }
  if (action === 'remember') {
    if (result.duplicate) return say('Eso ya lo tenía anotado.', 'I already had that saved.', lang);
    if (result.reason === 'full') return say('La memoria está llena: no pude anotar eso.', "Memory is full: I couldn't save that.", lang);
    if (!result.ok) return say('No pude anotar eso.', "I couldn't save that.", lang);
    return say(`Listo, lo anoté: ${result.fact}.`, `Got it, I saved: ${result.fact}.`, lang);
  }
  if (action === 'forget') {
    if (!result.removed?.length) return say('No encontré eso en lo que tengo anotado.', "I didn't find that in what I have saved.", lang);
    return say(`Listo, olvidé: ${result.removed.join('. ')}.`, `Done, I forgot: ${result.removed.join('. ')}.`, lang);
  }
  return say('No pude tocar la memoria.', "I couldn't update memory.", lang);
}

module.exports = {
  MEMORY_MAX_CHARS,
  parseMemoryCommand,
  rememberFact,
  forgetFact,
  recallFacts,
  runMemoryCommand,
  memoryReply,
};
