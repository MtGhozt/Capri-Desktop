import { pickUi } from './ui-labels.js';

export function messageBadge(state, lang = document.documentElement.lang === 'en' ? 'en' : 'es') {
  const badges = pickUi(lang).bubble.badges;
  return badges[state] || badges.ONLINE;
}
