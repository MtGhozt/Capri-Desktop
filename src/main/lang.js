'use strict';

// Capri speech and UI are es or en. Tray copy in labels.js may still list other languages.

function resolveLang(setting, preferred = []) {
  if (setting === 'es' || setting === 'en') return setting;
  for (const tag of preferred) {
    const base = String(tag || '').toLowerCase().split(/[-_]/)[0];
    if (!base) continue;
    return base === 'es' ? 'es' : 'en';
  }
  return 'en';
}

function systemLanguages(app) {
  const list = typeof app?.getPreferredSystemLanguages === 'function'
    ? app.getPreferredSystemLanguages()
    : [];
  return [...list, app?.getSystemLocale?.(), app?.getLocale?.()];
}

function withSpeechLang(cfg, preferred) {
  return { ...cfg, lang: resolveLang(cfg?.lang, preferred) };
}

module.exports = { resolveLang, systemLanguages, withSpeechLang };
