'use strict';

// Resolved speech language for modules that are not already inside replies.js.
// Tests without Electron stay Spanish; a saved 'en' or an English system ('auto') is English.

function resolvedSpeechLang() {
  try {
    const { app } = require('electron');
    const { resolveLang, systemLanguages } = require('./lang');
    const config = require('./config');
    const setting = config.load().lang;
    if (setting !== 'es' && setting !== 'en' && setting !== 'auto') return 'es';
    return resolveLang(setting, systemLanguages(app));
  } catch {
    return 'es';
  }
}

function say(es, en, lang) {
  const resolved = lang === 'en' || lang === 'es' ? lang : resolvedSpeechLang();
  return resolved === 'en' ? en : es;
}

module.exports = { resolvedSpeechLang, say };
