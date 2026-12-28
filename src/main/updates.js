'use strict';

// Optional check against GitHub Releases. Never blocks boot; failures stay quiet in the log.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const REPO = 'MtGhozt/Capri-Desktop';
const RELEASES_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
const DAY_MS = 24 * 60 * 60 * 1000;

function parseTag(tag) {
  const m = String(tag || '').trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function isNewer(remote, local) {
  const a = parseTag(remote);
  const b = parseTag(local);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return false;
}

function due({ enabled, lastCheck, now = Date.now(), everyMs = DAY_MS } = {}) {
  if (enabled === false) return false;
  const last = Number(lastCheck) || 0;
  return !last || now - last >= everyMs;
}

// Windows installer + checksum list from a release's assets (null when the release lacks them).
function pickAssets(assets, version) {
  const filename = `Capri-Setup-${version}.exe`;
  const url = (name) => (Array.isArray(assets) ? assets : [])
    .find((a) => a?.name === name)?.browser_download_url || null;
  return { filename, installerUrl: url(filename), sumsUrl: url('SHA256SUMS.txt') };
}

// Only GitHub's own hosts, https only (the download URL redirects to the *.githubusercontent.com ones).
const UPDATE_HOSTS = new Set([
  'github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com',
]);

function isAllowedUpdateUrl(url) {
  try {
    const u = new URL(String(url));
    return u.protocol === 'https:' && UPDATE_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

// <64 hex>  <name> (or <hex> *<name>) lines; the lower-case hash for ilename, else null.
function parseSha256Sums(text, filename) {
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = line.match(/^([0-9a-fA-F]{64})\s+\*?(.+?)\s*$/);
    if (m && m[2] === filename) return m[1].toLowerCase();
  }
  return null;
}

const STALL_MS = 60_000;
const STALL_MESSAGE = 'La descarga se colgó (sin datos 60 s).';
const NOTES_MAX_BYTES = 16 * 1024;

function cleanReleaseNotes(raw, maxBytes = NOTES_MAX_BYTES) {
  let text = String(raw || '')
    .replace(/\r\n?/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  const headingMatch = text.match(/^(?:[ \t]*-{3,}[ \t]*\n+)?[ \t]*(?:#{1,6}[ \t]+|\*{2})?(?:sha-?256(?:sums?(?:\.txt)?)?|checksums?)\b/im);
  const hashMatch = text.match(/^(?:[ \t]*```[^\n]*\n)?[ \t]*[0-9a-f]{64}[ \t]+\*?\S+/im);
  const cuts = [headingMatch?.index, hashMatch?.index].filter((i) => typeof i === 'number');
  if (cuts.length) text = text.slice(0, Math.min(...cuts));
  text = text.replace(/\n{3,}/g, '\n\n').trim();
  if (Buffer.byteLength(text, 'utf8') > maxBytes) {
    const budget = Math.max(0, maxBytes - 3);
    const cut = Buffer.from(text, 'utf8').subarray(0, budget).toString('utf8').replace(/\uFFFD+$/, '').trimEnd();
    text = `${cut}…`;
  }
  return text;
}

function readWithStall(reader, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Object.assign(new Error(STALL_MESSAGE), { code: 'STALL' })), ms);
    reader.read().then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); },
    );
  });
}

async function getAllowed(url, fetchImpl) {
  if (!isAllowedUpdateUrl(url)) {
    throw new Error(require('./speech-lang').say('URL de actualización no permitida.', 'Update URL is not allowed.'));
  }
  const res = await fetchImpl(url, { headers: { 'User-Agent': 'Capri-Desktop', Accept: 'application/octet-stream' } });
  if (!res.ok) throw new Error(`http ${res.status}`);
  if (res.url && !isAllowedUpdateUrl(res.url)) {
    throw new Error(require('./speech-lang').say(
      'La descarga fue redirigida a un host no permitido.',
      'The download was redirected to a disallowed host.',
    ));
  }
  return res;
}

// Downloads the installer next to its SHA256SUMS.txt hash; resolves with the verified file path.
// A file whose SHA-256 does not match is deleted and rejected: an unverified binary is never returned.
async function downloadAndVerifyUpdate({
  installerUrl, sumsUrl, filename, destDir, onProgress, fetchImpl = fetch, stallMs = STALL_MS,
} = {}) {
  if (!installerUrl || !sumsUrl || !/^Capri-Setup-[\w.-]+\.exe$/.test(String(filename))) {
    throw new Error('El release no trae el instalador o SHA256SUMS.txt.');
  }
  const sums = await getAllowed(sumsUrl, fetchImpl);
  const expected = parseSha256Sums(await sums.text(), filename);
  if (!expected) {
    throw new Error(require('./speech-lang').say(
      `SHA256SUMS.txt no tiene un hash válido para ${filename}`,
      `SHA256SUMS.txt has no valid hash for ${filename}`,
    ));
  }
  const res = await getAllowed(installerUrl, fetchImpl);
  await fs.promises.mkdir(destDir, { recursive: true });
  const tmp = path.join(destDir, `.download`);
  const final = path.join(destDir, filename);
  const total = Number(res.headers?.get?.('content-length')) || 0;
  const hash = crypto.createHash('sha256');
  let received = 0;
  const report = () => onProgress?.({
    received,
    total,
    percent: total ? Math.min(100, Math.floor((received * 100) / total)) : 0,
    phase: 'downloading',
  });
  let fh;
  try {
    fh = await fs.promises.open(tmp, 'w');
    if (res.body?.getReader) {
      const reader = res.body.getReader();
      try {
        for (;;) {
          const { done, value } = await readWithStall(reader, stallMs);
          if (done) break;
          hash.update(value);
          await fh.write(value);
          received += value.byteLength;
          report();
        }
      } catch (err) {
        reader.cancel().catch(() => {});
        throw err;
      }
    } else {
      const buf = Buffer.from(await res.arrayBuffer());
      hash.update(buf);
      await fh.write(buf);
      received = buf.length;
      report();
    }
    await fh.close();
    fh = null;
    onProgress?.({ received, total: total || received, percent: 100, phase: 'verifying' });
    if (hash.digest('hex') !== expected) throw new Error('El instalador no coincide con SHA256SUMS.txt (checksum distinto).');
    await fs.promises.rename(tmp, final);
    return final;
  } catch (err) {
    await fh?.close().catch(() => {});
    await fs.promises.rm(tmp, { force: true }).catch(() => {});
    throw err;
  }
}

async function fetchLatest({ fetchImpl = fetch, timeoutMs = 4000, url = RELEASES_URL } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Capri-Desktop' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`http ${res.status}`);
    const json = await res.json();
    const tag = String(json.tag_name || '');
    const htmlUrl = String(json.html_url || `https://github.com/${REPO}/releases/latest`);
    if (!parseTag(tag)) throw new Error('bad tag');
    const version = tag.replace(/^v/i, '');
    return { tag, version, url: htmlUrl, body: cleanReleaseNotes(json.body), ...pickAssets(json.assets, version) };
  } finally {
    clearTimeout(timer);
  }
}

async function checkForUpdate({
  localVersion,
  skippedVersion,
  enabled,
  lastCheck,
  now = Date.now(),
  fetchImpl,
  timeoutMs,
} = {}) {
  if (!due({ enabled, lastCheck, now })) return { checked: false, update: null };
  try {
    const latest = await fetchLatest({ fetchImpl, timeoutMs });
    const skip = String(skippedVersion || '').replace(/^v/i, '');
    const remote = latest.version;
    if (skip && skip === remote) return { checked: true, update: null, latest };
    if (!isNewer(remote, localVersion)) return { checked: true, update: null, latest };
    return { checked: true, update: latest, latest };
  } catch (err) {
    return { checked: true, update: null, error: err.message || String(err) };
  }
}

module.exports = {
  REPO, RELEASES_URL, DAY_MS, NOTES_MAX_BYTES, parseTag, isNewer, due, fetchLatest, checkForUpdate,
  pickAssets, isAllowedUpdateUrl, parseSha256Sums, cleanReleaseNotes, downloadAndVerifyUpdate,
};
