'use strict';

// Links and copy for Ajustes › Acerca de.

const { uiLabels } = require('./ui-labels');

const KOFI_URL = 'https://ko-fi.com/mtghozt';

const LINKS = {
  github: 'https://github.com/MtGhozt/Capri-Desktop',
  releases: 'https://github.com/MtGhozt/Capri-Desktop/releases',
  issues: 'https://github.com/MtGhozt/Capri-Desktop/issues/new',
  readme: 'https://github.com/MtGhozt/Capri-Desktop#readme',
  changelog: 'https://github.com/MtGhozt/Capri-Desktop/blob/main/CHANGELOG.md',
  license: 'https://github.com/MtGhozt/Capri-Desktop/blob/main/LICENSE',
  tiktok: 'https://www.tiktok.com/@mtghozt',
  discord: 'https://discord.gg/wmVfYdjpdA',
  kofi: KOFI_URL,
};

const AUTHOR = 'MtGhozt';

// Hosts Capri may open from Acerca de / Cerebro / help "?" (http or https only).
const OPEN_HOSTS = new Set([
  'discord.gg', 'discord.com', 'www.discord.com',
  'tiktok.com', 'www.tiktok.com',
  'github.com',
  'python.org', 'www.python.org',
  'build.nvidia.com', 'aistudio.google.com',
  'console.anthropic.com', 'console.x.ai', 'platform.openai.com',
  'console.groq.com', 'console.mistral.ai', 'platform.deepseek.com',
  'openrouter.ai',
  'developer.spotify.com',
  'ko-fi.com', 'www.ko-fi.com',
]);

function isAllowedOpenUrl(url) {
  try {
    const u = new URL(String(url || ''));
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const host = u.hostname.toLowerCase();
    if (!OPEN_HOSTS.has(host) && !host.endsWith('.discord.com')) return false;
    if (host === 'github.com' && !u.pathname.startsWith('/MtGhozt/Capri-Desktop')) return false;
    return true;
  } catch {
    return false;
  }
}

/** Display label for UI chrome ("v0.2.9"); same version string Acerca de shows. */
function formatVersionLabel(version) {
  const v = String(version || '').replace(/^v/i, '').trim();
  return v ? `v${v}` : '';
}

function aboutInfo({ version, lang } = {}) {
  const a = uiLabels(lang).about;
  return {
    name: 'Capri',
    version: String(version || ''),
    author: AUTHOR,
    icon: '../../assets/icons/capri.png',
    community: [
      LINKS.discord ? { id: 'discord', label: 'Discord', url: LINKS.discord } : null,
      LINKS.tiktok ? { id: 'tiktok', label: 'TikTok', url: LINKS.tiktok } : null,
    ].filter(Boolean),
    dev: [
      { id: 'readme', label: a.guide, url: LINKS.readme },
      { id: 'github', label: 'GitHub', url: LINKS.github },
      { id: 'issues', label: a.reportBug, url: LINKS.issues },
      { id: 'changelog', label: a.changelog, url: LINKS.changelog },
    ],
    donate: KOFI_URL ? [{ id: 'kofi', label: 'Ko-fi', url: KOFI_URL }] : [],
    other: [
      { id: 'license', label: a.license, url: LINKS.license },
      { id: 'check-updates', label: a.checkUpdates, action: 'check-updates' },
      { id: 'diagnose', label: a.diagnose, action: 'diagnose' },
      { id: 'open-log', label: a.openLog, action: 'open-log' },
      { id: 'share-logs', label: a.shareLogs, action: 'share-logs' },
    ],
    links: LINKS,
  };
}

module.exports = { LINKS, KOFI_URL, AUTHOR, OPEN_HOSTS, isAllowedOpenUrl, aboutInfo, formatVersionLabel };
