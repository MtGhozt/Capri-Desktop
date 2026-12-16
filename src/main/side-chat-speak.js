'use strict';

// Side-chat replies: one short spoken line; the full answer stays in the chat window.

const { cleanText } = require('./chat-text');

const CODE_LINE = 'Te dejé el código en el chat';
const MAX_LEN = 120;
const SENTENCE_END = /(?<!\d)[.!?…]+(?:["»”')\]]+)?/;

function fencedChars(raw) {
  const text = String(raw ?? '');
  let n = 0;
  for (const m of text.matchAll(/```[\s\S]*?```/g)) n += m[0].length;
  return n;
}

function mostlyCode(raw) {
  const text = String(raw ?? '');
  if (!/```/.test(text)) return false;
  const lead = cleanText(text.split(/```/)[0]).trim();
  if (lead.length >= 8) return false;
  const prose = cleanText(text).trim();
  if (!prose) return true;
  return fencedChars(text) >= text.length * 0.45;
}

function firstSentence(plain) {
  const trimmed = String(plain || '').trim();
  if (!trimmed) return '';
  const match = SENTENCE_END.exec(trimmed);
  if (!match) return trimmed;
  return trimmed.slice(0, match.index + match[0].length).trim();
}

function truncateLine(line) {
  const text = String(line || '').trim();
  if (text.length <= MAX_LEN) return text;
  const cut = text.slice(0, MAX_LEN);
  const at = cut.lastIndexOf(' ');
  return (at > 40 ? cut.slice(0, at) : cut).trim();
}

/** Plain text for TTS from a full model reply (side chat only). */
function codeLine() {
  return require('./speech-lang').say(CODE_LINE, 'I left the code in the chat');
}

function sideChatSpeakLine(raw) {
  if (mostlyCode(raw)) return codeLine();
  const plain = cleanText(raw);
  if (!plain) return codeLine();
  return truncateLine(firstSentence(plain));
}

module.exports = { sideChatSpeakLine, CODE_LINE, MAX_LEN };