'use strict';

const path = require('node:path');
const { spawn } = require('node:child_process');
const { redactSpotifyConfig } = require('./spotify');
const {
  findNamidaTrack, listNamidaFiles, shuffleInPlace, writeNamidaM3u,
} = require('./namida-search');

// PowerShell can't read inside app.asar: in the packaged app the script sits in app.asar.unpacked
const unpackedPath = (p) => p.split(`app.asar${path.sep}`).join(`app.asar.unpacked${path.sep}`);
const KEY_SCRIPT = unpackedPath(path.join(__dirname, 'media-keys.ps1'));
const VOLUME_SCRIPT = unpackedPath(path.join(__dirname, 'session-volume.ps1'));
const NOW_PLAYING_SCRIPT = unpackedPath(path.join(__dirname, 'now-playing.ps1'));

const YT_SEARCH = 'https://www.youtube.com/results?search_query=';
const YT_HOME = 'https://music.youtube.com/';
const YT_VIDEO_ID = /"videoId":"([A-Za-z0-9_-]{11})"/;
const BROWSER = /chrome|msedge|firefox|brave/i;

function extractVideoId(html) {
  return YT_VIDEO_ID.exec(String(html || ''))?.[1] || null;
}

// PowerShell writes one TSV line: SMTC<TAB>app<TAB>title<TAB>artist, or WINDOW<TAB>title.
function parseWindowTitle(raw) {
  const title = String(raw || '').trim().replace(/\s*[•·]\s*Namida\s*$/i, '').trim();
  if (!title) return null;
  const parts = title.split(/\s+[-–—]\s+/);
  if (parts.length === 2 && parts[0] && parts[1]) return { artist: parts[0].trim(), track: parts[1].trim() };
  return { artist: '', track: title };
}

// The browser's media session is YouTube Music only when that player is chosen; Namida otherwise.
function parseNowPlaying(out, player = 'namida') {
  const lines = String(out || '').split(/\r?\n/);
  const source = player === 'youtube' ? BROWSER : /namida/i;
  const who = player === 'youtube' ? 'youtube' : 'namida';
  for (const line of lines) {
    const [kind, app, title, artist] = line.split('\t');
    if (kind !== 'SMTC' || !source.test(app || '') || !String(title || '').trim()) continue;
    return { ok: true, player: who, track: title.trim(), artist: String(artist || '').trim() };
  }
  if (player === 'youtube') return { ok: false };
  for (const line of lines) {
    const [kind, raw] = line.split('\t');
    if (kind !== 'WINDOW') continue;
    const parsed = parseWindowTitle(raw);
    if (parsed) return { ok: true, player: 'namida', via: 'window', ...parsed };
  }
  return { ok: false };
}

// 3 s is enough for SMTC; Windows keeps the answer in a session, not a dialog.
function readNowPlaying(spawnProcess, script = NOW_PLAYING_SCRIPT, timeoutMs = 3000) {
  return new Promise((resolve) => {
    let out = '';
    let done = false;
    let timer = null;
    const finish = (text) => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      resolve(text);
    };
    let child;
    try {
      child = spawnProcess('powershell.exe', [
        '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script,
      ], { windowsHide: true });
    } catch {
      return finish('');
    }
    timer = setTimeout(() => {
      try { child.kill(); } catch { /* already gone */ }
      finish('');
    }, timeoutMs);
    child.stdout?.on('data', (chunk) => { out += String(chunk); });
    child.once('error', () => finish(''));
    child.once('close', () => finish(out));
  });
}

const ACTIONS = new Set(['pause', 'play', 'next', 'previous', 'volumeUp', 'volumeDown', 'mute', 'unmute']);
const VOLUME_ACTIONS = new Set(['volumeUp', 'volumeDown', 'mute', 'unmute']);
const NO_PLAYER = 'No tienes un reproductor de música elegido. Elige uno en el menú, en MÚSICA.';
const NO_MUSIC_APP = 'No encuentro el reproductor de música sonando, choom. Abrilo y pedime de nuevo.';
const QUEUE_CAP = 80;

function createMusic({
  config, apps, sendKey, sendVolume, spotify, isRunning = () => false, spawnProcess = spawn,
  wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  openExternal = null, findTrack = findNamidaTrack, listFiles = listNamidaFiles,
  writePlaylist = writeNamidaM3u, readNowPlaying: readTrack = null, log = () => {},
  fetcher = fetch,
} = {}) {
  const t = (es, en) => require('./speech-lang').say(es, en);
  const key = (action) => sendKey(action, KEY_SCRIPT);
  const volumeSession = (action, processNames) => {
    if (!sendVolume) return Promise.reject(new Error('session volume unavailable'));
    return sendVolume(action, processNames, VOLUME_SCRIPT);
  };
  const playerApp = () => apps?.().find((item) => item.name.toLowerCase() === 'namida');

  function volumeProcesses(preferred) {
    if (preferred === 'spotify') return ['Spotify', 'SpotifyEXE'];
    if (preferred === 'youtube') return ['chrome', 'msedge', 'firefox', 'brave'];
    return ['namida', 'Namida'];
  }

  // Music only: Spotify Web API when connected, else that app's Windows audio session. Never master.
  async function adjustVolume(action) {
    const preferred = config.load().music?.player || 'namida';
    if (preferred === 'none') return { ok: false, error: t(NO_PLAYER, 'No music player is selected. Pick one in the menu, under MUSIC.') };
    if (preferred === 'spotify' && spotify?.volume) {
      const api = await spotify.volume(action).catch(() => null);
      if (api?.ok) return { ...api, action };
    }
    const processes = volumeProcesses(preferred);
    try {
      await volumeSession(action, processes);
      return { ok: true, action, player: preferred, via: 'session' };
    } catch (err) {
      log(`session volume failed: ${err.message}`);
      return { ok: false, error: t(NO_MUSIC_APP, "I can't find the music player running, choom. Open it and ask again.") };
    }
  }

  // Spotify through its own URI: the desktop app or the Store one answers it
  async function openSpotify() {
    if (typeof openExternal !== 'function') return { ok: false, error: t('No pude abrir Spotify.', "I couldn't open Spotify.") };
    try {
      await openExternal('spotify:');
      return { ok: true, player: 'spotify' };
    } catch {
      return { ok: false, error: t('No pude abrir Spotify. ¿Está instalado?', "I couldn't open Spotify. Is it installed?") };
    }
  }

  // YouTube Music has no API: the user's browser is the player. We only open URLs.
  async function openYouTubeMusic() {
    if (typeof openExternal !== 'function') return { ok: false, error: t('No pude abrir YouTube Music.', "I couldn't open YouTube Music.") };
    await openExternal(YT_HOME);
    return { ok: true, player: 'youtube' };
  }

  // Search page → first videoId → watch URL; a failed fetch still ends on the search page.
  async function playYouTubeQuery(query) {
    if (typeof openExternal !== 'function') return { ok: false, error: t('No pude abrir YouTube Music.', "I couldn't open YouTube Music.") };
    let id = null;
    // 4 s: a slow Google page becomes the search fallback, not a hung command
    try {
      const response = await fetcher(`${YT_SEARCH}${encodeURIComponent(query)}`, {
        signal: AbortSignal.timeout(4000),
      });
      id = extractVideoId(await response.text());
    } catch { /* offline or timeout: search page */ }
    if (id) {
      await openExternal(`https://music.youtube.com/watch?v=${id}`);
      return { ok: true, action: 'query', player: 'youtube', track: query, artist: '' };
    }
    await openExternal(`https://music.youtube.com/search?q=${encodeURIComponent(query)}`);
    return {
      ok: true, action: 'query', player: 'youtube', searchOnly: true,
      query, track: query, artist: '',
    };
  }

  // "abre el reproductor de música": whichever one is chosen in Ajustes › MÚSICA
  async function openPlayer() {
    const preferred = config.load().music?.player || 'namida';
    if (preferred === 'none') return { ok: false, error: t(NO_PLAYER, 'No music player is selected. Pick one in the menu, under MUSIC.') };
    if (preferred === 'spotify') return openSpotify();
    if (preferred === 'youtube') return openYouTubeMusic();
    const app = playerApp();
    if (!app?.target) return { ok: false, error: t('No encuentro Namida en tus apps. Agrégala en el menú APPS.', "I can't find Namida in your apps. Add it in the APPS menu.") };
    spawnProcess(app.target, [], { detached: true, stdio: 'ignore' }).unref();
    return { ok: true, player: 'namida' };
  }

  // "pon música": the chosen player, never the global key over whatever had media focus
  async function startPlayer() {
    const preferred = config.load().music?.player || 'namida';
    if (preferred === 'none') return { ok: false, error: t(NO_PLAYER, 'No music player is selected. Pick one in the menu, under MUSIC.') };
    if (preferred === 'youtube') {
      const opened = await openYouTubeMusic();
      return opened.ok ? { ...opened, action: 'start' } : opened;
    }
    if (preferred !== 'spotify') return startNamida();
    const api = spotify?.resume ? await spotify.resume(openSpotify).catch(() => null) : null;
    // API play worked (Premium + active device)
    if (api?.ok && !api.opened && !api.fallback) {
      return { ok: true, action: 'start', player: 'spotify' };
    }
    // Free / no token / no device: media play (toggle). resume() may already have opened the app.
    if (!api?.opened) {
      const opened = await openSpotify();
      if (!opened.ok) return opened;
    }
    await wait(900);
    await key('play');
    return {
      ok: true, action: 'start', player: 'spotify', via: 'media-keys',
      freeHint: true, notConnected: Boolean(api?.fallback),
    };
  }

  function namidaQueue(leadPath = null) {
    const files = listFiles();
    if (!files.length) return null;
    const rest = files.filter((p) => p !== leadPath);
    shuffleInPlace(rest);
    const ordered = leadPath ? [leadPath, ...rest] : shuffleInPlace(files.slice());
    return writePlaylist(ordered.slice(0, QUEUE_CAP));
  }

  async function startNamida() {
    const app = playerApp();
    if (!app?.target) {
      return { ok: false, error: t('No encuentro Namida en tus apps. Agrégala en el menú APPS.', "I can't find Namida in your apps. Add it in the APPS menu.") };
    }
    // Hand Namida a shuffled .m3u so next/previous walk the library. Opening a bare exe + play
    // key toggles pause (VK_MEDIA_PLAY_PAUSE) and leaves a one-track queue.
    const playlist = namidaQueue();
    const running = await isRunning('namida');
    if (playlist) {
      spawnProcess(app.target, [playlist], { detached: true, stdio: 'ignore' }).unref();
      await wait(running ? 500 : 2500);
      // file/m3u handoff already starts playback — a play key would pause it
      return { ok: true, action: 'start', player: 'namida', queue: true };
    }
    spawnProcess(app.target, [], { detached: true, stdio: 'ignore' }).unref();
    if (!running) await wait(3000);
    await key('play');
    return { ok: true, action: 'start', player: 'namida', queue: false };
  }

  async function playNamidaQuery(query) {
    const hit = findTrack(query);
    if (!hit) return { ok: false };
    log(`namida match: ${hit.title} score=${hit.score}`);
    const app = playerApp();
    if (!app?.target) {
      return { ok: false, error: t('No encuentro Namida en tus apps. Agrégala en el menú APPS.', "I can't find Namida in your apps. Add it in the APPS menu.") };
    }
    // Lead with the match inside a library queue when we can; bare file = one-track next/prev.
    const playlist = namidaQueue(hit.path) || hit.path;
    const running = await isRunning('namida');
    spawnProcess(app.target, [playlist], { detached: true, stdio: 'ignore' }).unref();
    await wait(running ? 400 : 2500);
    return {
      ok: true, action: 'query', player: 'namida',
      track: hit.title, artist: hit.artist || '', path: hit.path,
      queue: playlist !== hit.path,
    };
  }

  async function playSpotifyQuery(query) {
    let api = null;
    if (spotify) {
      // search or play blowing up (free account, no device) still ends in the app, not an error
      api = await spotify.playQuery(query, openExternal).catch(() => null);
      if (api?.ok) return { ...api, action: 'query', player: 'spotify' };
    }
    if (typeof openExternal !== 'function') {
      return { ok: false, error: t('No pude abrir Spotify.', "I couldn't open Spotify.") };
    }
    const notConnected = Boolean(spotify && api?.fallback);
    const uri = `spotify:search:${query}`;
    await openExternal(uri);
    return {
      ok: true, action: 'query', player: 'spotify', searchOnly: true,
      query, track: query, artist: '', notConnected,
    };
  }

  async function playQuery(query) {
    const cfg = config.load();
    const preferred = cfg.music?.player || 'namida';
    if (preferred === 'none') return { ok: false, error: t(NO_PLAYER, 'No music player is selected. Pick one in the menu, under MUSIC.') };
    if (preferred === 'youtube') return playYouTubeQuery(query);
    const order = preferred === 'spotify' ? ['spotify', 'namida'] : ['namida', 'spotify'];
    let lastMiss = null;
    for (const who of order) {
      const result = who === 'spotify'
        ? await playSpotifyQuery(query)
        : await playNamidaQuery(query);
      if (result?.ok) return result;
      if (result?.error) lastMiss = result;
    }
    if (lastMiss?.error && /apps|reproductor elegido/i.test(lastMiss.error)) return lastMiss;
    return { ok: false, error: t(`No encontré «${query}».`, `I couldn't find "${query}".`) };
  }

  async function command(parsed) {
    const cfg = config.load();
    if (VOLUME_ACTIONS.has(parsed.action)) return adjustVolume(parsed.action);
    if (ACTIONS.has(parsed.action)) {
      if (parsed.action === 'previous') {
        await key(parsed.action);
        await wait(150);
        await key(parsed.action);
      } else {
        await key(parsed.action);
      }
      return { ok: true, action: parsed.action };
    }
    if (parsed.action === 'open') return openPlayer();
    if (parsed.action === 'start') return startPlayer();
    if (parsed.action === 'nowPlaying') {
      const local = readTrack ? parseNowPlaying(await readTrack().catch(() => ''), cfg.music?.player) : { ok: false };
      if (local.ok) return local;
      if (cfg.music?.spotify?.clientId && spotify?.nowPlaying) {
        const result = await spotify.nowPlaying();
        if (result?.ok) return result;
      }
      return { ok: false, error: t('No sé qué está sonando en Namida.', "I don't know what's playing in Namida.") };
    }
    if (parsed.action === 'query') {
      if (parsed.player === 'youtube') return playYouTubeQuery(parsed.query);
      if (parsed.player === 'spotify') return playSpotifyQuery(parsed.query);
      return playQuery(parsed.query);
    }
    return { ok: false, error: t('No entendí qué hacer con la música.', "I didn't understand what to do with the music.") };
  }

  return { command, redactSpotifyConfig, playQuery };
}

module.exports = {
  createMusic, KEY_SCRIPT, VOLUME_SCRIPT, NOW_PLAYING_SCRIPT, unpackedPath, NO_MUSIC_APP,
  parseNowPlaying, readNowPlaying, extractVideoId,
};
