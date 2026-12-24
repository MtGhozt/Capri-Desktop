'use strict';

// Capri speech and UI are es or en; an old config naming another language resolves the same way.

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

// English mode reads persona-en.md next to persona.md. Any other path stays put.
function personaFile(personaPath, lang) {
  if (lang !== 'en') return personaPath || '';
  const raw = String(personaPath || '');
  return /persona\.md$/i.test(raw) ? raw.replace(/persona\.md$/i, 'persona-en.md') : '';
}

module.exports = { resolveLang, systemLanguages, withSpeechLang, personaFile };
