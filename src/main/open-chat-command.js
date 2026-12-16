'use strict';

// Open the side-chat window by voice: "abrí el chat", "abrime el chat" (accents normalized).

const { normalizeCommandText } = require('./command-text');

const OPEN_CHAT_RE = /^(?:(?:abre|abri|abreme|abrime|abrir)(?:\s+(?:el|la))?|(?:open|show)(?:\s+(?:the|my))?)\s+chat$/;

const isOpenChatCommand = (text) => OPEN_CHAT_RE.test(normalizeCommandText(text));

module.exports = { isOpenChatCommand };