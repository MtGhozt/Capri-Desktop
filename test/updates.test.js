'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {
  isNewer, due, checkForUpdate, parseTag, pickAssets, isAllowedUpdateUrl, parseSha256Sums,
  downloadAndVerifyUpdate,
} = require('../src/main/updates');
const upd = require('../src/main/update-install');

test('tag compare: only a higher semver counts as an update', () => {
  assert.equal(isNewer('0.1.3', '0.1.2'), true);
  assert.equal(isNewer('v0.2.0', '0.1.9'), true);
  assert.equal(isNewer('0.1.2', '0.1.2'), false);
  assert.equal(isNewer('0.1.1', '0.1.2'), false);
  assert.deepEqual(parseTag('v1.2.3-beta'), [1, 2, 3]);
});

test('due at most once per day, and never when disabled', () => {
  const now = 1_000_000;
  assert.equal(due({ enabled: false, lastCheck: 0, now }), false);
  assert.equal(due({ enabled: true, lastCheck: 0, now }), true);
  assert.equal(due({ enabled: true, lastCheck: now - 1000, now }), false);
  assert.equal(due({ enabled: true, lastCheck: now - 25 * 60 * 60 * 1000, now }), true);
});

test('checkForUpdate: newer tag returns the release; skip and failures stay quiet', async () => {
  const fetchOk = async () => ({
    ok: true,
    json: async () => ({ tag_name: 'v0.1.3', html_url: 'https://github.com/MtGhozt/Capri-Desktop/releases/tag/v0.1.3' }),
  });
  const hit = await checkForUpdate({
    localVersion: '0.1.2', lastCheck: 0, enabled: true, fetchImpl: fetchOk, now: 10,
  });
  assert.equal(hit.update.version, '0.1.3');
  assert.match(hit.update.url, /releases/);

  const skipped = await checkForUpdate({
    localVersion: '0.1.2', skippedVersion: '0.1.3', lastCheck: 0, enabled: true, fetchImpl: fetchOk, now: 10,
  });
  assert.equal(skipped.update, null);

  const fail = await checkForUpdate({
    localVersion: '0.1.2', lastCheck: 0, enabled: true, now: 10,
    fetchImpl: async () => { throw new Error('offline'); },
  });
  assert.equal(fail.update, null);
  assert.match(fail.error, /offline/);
});

const NAME = 'Capri-Setup-0.4.0.exe';
const GH = 'https://github.com/MtGhozt/Capri-Desktop/releases/download/v0.4.0/';
const BODY = Buffer.from('fake installer bytes '.repeat(500));
const HASH = crypto.createHash('sha256').update(BODY).digest('hex');

function fakeFetch({ sums = `${HASH}  ${NAME}\n`, body = BODY } = {}) {
  return async (url) => (String(url).endsWith('SHA256SUMS.txt')
    ? new Response(sums)
    : new Response(body, { headers: { 'content-length': String(body.length) } }));
}
const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'capri-upd-'));
const args = (over = {}) => ({
  installerUrl: GH + NAME, sumsUrl: GH + 'SHA256SUMS.txt', filename: NAME, destDir: tmpDir(), ...over,
});

test('pickAssets: finds installer and SHA256SUMS urls, null when missing', () => {
  const assets = [
    { name: 'SHA256SUMS.txt', browser_download_url: GH + 'SHA256SUMS.txt' },
    { name: NAME, browser_download_url: GH + NAME },
  ];
  assert.deepEqual(pickAssets(assets, '0.4.0'), {
    filename: NAME, installerUrl: GH + NAME, sumsUrl: GH + 'SHA256SUMS.txt',
  });
  assert.equal(pickAssets(undefined, '0.4.0').installerUrl, null);
});

test('host allowlist: https GitHub hosts only', () => {
  assert.equal(isAllowedUpdateUrl(GH + NAME), true);
  assert.equal(isAllowedUpdateUrl('https://objects.githubusercontent.com/x'), true);
  assert.equal(isAllowedUpdateUrl('https://release-assets.githubusercontent.com/x'), true);
  assert.equal(isAllowedUpdateUrl('http://github.com/x'), false);
  assert.equal(isAllowedUpdateUrl('https://github.com.evil.io/x'), false);
  assert.equal(isAllowedUpdateUrl('nope'), false);
});

test('parseSha256Sums: finds the file, ignores malformed lines', () => {
  const text = `${'A'.repeat(64)}  other.exe\r\n${HASH} *${NAME}\r\nbad  ${NAME}`;
  assert.equal(parseSha256Sums(text, NAME), HASH);
  assert.equal(parseSha256Sums(text, 'other.exe'), 'a'.repeat(64));
  assert.equal(parseSha256Sums(text, 'missing.exe'), null);
  assert.equal(parseSha256Sums('short  ' + NAME, NAME), null);
});

test('downloadAndVerifyUpdate: matching SHA-256 returns the file and reports progress', async () => {
  const seen = [];
  const a = args({ onProgress: (p) => seen.push(p) });
  const file = await downloadAndVerifyUpdate({ ...a, fetchImpl: fakeFetch() });
  assert.equal(file, path.join(a.destDir, NAME));
  assert.deepEqual(fs.readFileSync(file), BODY);
  assert.equal(seen.at(-1).percent, 100);
  assert.equal(seen.at(-1).total, BODY.length);
});

test('downloadAndVerifyUpdate: checksum mismatch deletes the temp file and rejects', async () => {
  const a = args();
  await assert.rejects(
    downloadAndVerifyUpdate({ ...a, fetchImpl: fakeFetch({ body: Buffer.from('tampered') }) }),
    /checksum/,
  );
  assert.deepEqual(fs.readdirSync(a.destDir), []);
});

test('downloadAndVerifyUpdate: missing asset, missing hash and bad host reject before installing', async () => {
  await assert.rejects(downloadAndVerifyUpdate({ ...args({ installerUrl: null }), fetchImpl: fakeFetch() }), /instalador/);
  await assert.rejects(downloadAndVerifyUpdate({ ...args(), fetchImpl: fakeFetch({ sums: 'junk' }) }), /SHA256SUMS/);
  const bad = args({ installerUrl: 'https://evil.example.com/' + NAME });
  await assert.rejects(downloadAndVerifyUpdate({ ...bad, fetchImpl: fakeFetch() }), /no permitida/);
  assert.deepEqual(fs.readdirSync(bad.destDir), []);
});

test('installUpdate: verified file is spawned detached then app quits; failure never spawns', async () => {
  upd.setAvailable({ version: '0.4.0', url: GH, installerUrl: GH + NAME, sumsUrl: GH + 'SHA256SUMS.txt', filename: NAME });
  const calls = [];
  const app = { getPath: () => os.tmpdir(), quit: () => calls.push('quit') };
  const spawn = (exe, a, o) => { calls.push(['spawn', exe, a, o.detached]); return { unref: () => {} }; };
  const bad = await upd.installUpdate({ app, spawn, download: async () => { throw new Error('boom'); } });
  assert.equal(bad.ok, false);
  assert.match(bad.message, /boom/);
  assert.deepEqual(calls, []);
  const ok = await upd.installUpdate({ app, spawn, download: async () => 'C:\\t\\x.exe' });
  assert.equal(ok.ok, true);
  assert.deepEqual(calls, [['spawn', 'C:\\t\\x.exe', ['/S'], true], 'quit']);
});
