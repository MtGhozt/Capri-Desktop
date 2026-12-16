'use strict';

// What she answers when an order is recognized: PC and music lines, sleep/wake, her name, the
// clip, her hearing fixes, and timers. No model here: every function takes the parsed order and
// says the line itself. The turn pipeline and the IPC handlers call into this.

const { app, shell } = require('electron');

const config = require('./config');
const state = require('./state');
const pcActions = require('./pc-actions');
const { pickLine, fillLine } = require('./lines');
const { notesFor } = require('./whats-new');
const { abilitiesLines } = require('./abilities');
const { searchUrl } = require('./quick-search');
const { parseMusicCommand } = require('./music-command');
const { logEvent, voiceLogPath } = require('./log');
const { saveClip } = require('./clips');
const { hasNvidiaGpu } = require('./voice-install');
const { addFix, removeFix, cleanFixes } = require('./fixes');
const {
  formatWhen, normalizeTimeFormat, resolveFireAt, durationText, parseMoveTarget, findMatches, calendarUrl,
} = require('./reminders');
const { isWeatherOrHolidayQuestion } = require('./weather');
const { resolveLang, systemLanguages } = require('./lang');

function speechLang() {
  return resolveLang(config.load().lang, systemLanguages(app));
}

function say(es, en) {
  return speechLang() === 'en' ? en : es;
}

function createReplies(deps) {

  const {
    announce,
    showLine,
    commandReply,
    speakLine,
    followUp,
    goodnight,
    sendCommand,
    updateConfig,
    apps,
    allApps,
    askQuit,
    saveFix,
    dropFix,
    getMusic,
    getSystemFlow,
    getReminders,
    getWeather,
    getSettingsWindow,
    getLlm,
  } = deps;

  const MUSIC_LINE = {
    pause: 'musicaPausa',
    play: 'musicaPlay',
    next: 'musicaSiguiente',
    previous: 'musicaAnterior',
    volumeUp: 'musicaVolumen',
    volumeDown: 'musicaVolumen',
    mute: 'musicaMute',
    unmute: 'musicaMute',
    start: 'musicaInicio',
    query: 'musicaPlay',
  };

  async function pcReply(action, { chat = true } = {}) {
    try {
      const result = await pcActions.run(action, {
        openExternal: (url) => shell.openExternal(url),
        apps: allApps(),
        lang: speechLang(),
      });
      const tag = `${action.kind}:${action.value || ''}`;
      logEvent(voiceLogPath(), `[capri] pc ${tag} ${result?.ok ? 'ok' : `failed: ${result?.line || '?'}`}`);
      // window: always one combined line after every snap (partial fail still spoken)
      if (action.kind === 'window') {
        const line = result?.line || say('No pude mover la ventana.', "I couldn't move the window.");
        announce(line, { chat, badge: 'PC' });
        return { ok: !!result?.ok };
      }
      if (!result?.ok) {
        showLine(result?.line || say('No pude hacer eso en la PC.', "I couldn't do that on this PC."), { chat, badge: 'PC' });
        return { ok: false };
      }
      let line = say('Listo.', 'Done.');
      if (action.kind === 'snip') line = say('Listo, recortá lo que quieras.', 'Done — snip whatever you want.');
      else if (action.kind === 'files' && result.line) line = result.line;
      else if (action.kind === 'theme') line = action.value === 'dark' ? say('Modo oscuro.', 'Dark mode.') : say('Modo claro.', 'Light mode.');
      else if (action.kind === 'volume' && (action.value === 'mute' || action.value === 'unmute')) {
        line = pickLine('musicaMute');
      } else if (action.kind === 'volume') {
        line = pickLine('musicaVolumen');
      }
      announce(line, { chat, badge: 'PC' });
      return { ok: true };
    } catch (err) {
      logEvent(voiceLogPath(), `[capri] pc ${action.kind} failed: ${err.message}`);
      showLine(say('No pude hacer eso en la PC.', "I couldn't do that on this PC."), { chat, badge: 'PC' });
      return { ok: false };
    }
  }

  async function musicReply(parsed, { chat = true } = {}) {
    try {
      const result = await getMusic().command(parsed);
      logEvent(voiceLogPath(), `[capri] music ${parsed.action} ${result?.ok ? 'ok' : `failed: ${result?.error || '?'}`}`);
      if (!result?.ok) {
        const miss = parsed.action === 'query' && parsed.query
          ? say(`No encontré «${parsed.query}».`, `I couldn't find "${parsed.query}".`)
          : (result?.error || say('No pude hacer eso con la música.', "I couldn't do that with the music."));
        showLine(miss, { chat, badge: 'MUSIC' });
        return { ok: false };
      }
      let line;
      if (parsed.action === 'open') {
        const who = result.player === 'spotify' ? 'Spotify' : result.player === 'youtube' ? 'YouTube Music' : 'Namida';
        line = say(`Abro ${who}.`, `Opening ${who}.`);
      } else if (parsed.herSong) {
        line = pickLine('musicaSuCancion');
      } else if (result.searchOnly) {
        const where = result.player === 'youtube' ? 'YouTube Music' : 'Spotify';
        const connect = result.notConnected
          ? say(' Conectá Spotify en MÚSICA para que le dé play.', ' Connect Spotify under MUSIC so it can press play.')
          : '';
        line = say(
          `Abrí la búsqueda de «${result.query}» en ${where} — dale play al primero, choom.${connect}`,
          `I opened the search for "${result.query}" on ${where} — hit play on the first one, choom.${connect}`,
        );
      } else if (result.opened) {
        line = result.artist
          ? say(`Abrí «${result.track}» de ${result.artist} en Spotify — dale play.`, `I opened "${result.track}" by ${result.artist} on Spotify — hit play.`)
          : say(`Abrí «${result.track}» en Spotify — dale play.`, `I opened "${result.track}" on Spotify — hit play.`);
      } else if (result.freeHint || result.via === 'media-keys') {
        const connect = result.notConnected
          ? say(' Conectá Spotify en MÚSICA para que le dé play.', ' Connect Spotify under MUSIC so it can press play.')
          : '';
        line = say(
          'Spotify free no me deja el play por API, choom — te mandé la tecla de medios. Si sigue quieto, dale play tú.',
          "Spotify free won't let me press play through the API, choom — I sent the media key. If it stays quiet, hit play.",
        ) + connect;
      } else if (parsed.action === 'query' && result.track) {
        line = result.artist
          ? say(`Va, pongo «${result.track}» de ${result.artist}.`, `Okay, playing "${result.track}" by ${result.artist}.`)
          : say(`Va, pongo «${result.track}».`, `Okay, playing "${result.track}".`);
      } else if (result?.track) {
        line = say(`Está sonando «${result.track}» de ${result.artist}.`, `"${result.track}" by ${result.artist} is playing.`);
      } else {
        line = pickLine(MUSIC_LINE[parsed.action] || 'musicaPlay');
      }
      sendCommand('box-log', { kind: 'musica', text: parsed.action });
      sendCommand('music-state', { playing: !['pause', 'mute', 'volumeDown', 'volumeUp', 'open'].includes(parsed.action) });
      announce(line, { chat, badge: 'MUSIC' });
      return { ok: true };
    } catch (err) {
      console.error('[capri] music command failed:', err.message);
      logEvent(voiceLogPath(), `[capri] music ${parsed.action} failed: ${err.message}`);
      showLine(say('No pude controlar la música.', "I couldn't control the music."), { chat, badge: 'MUSIC' });
      return { ok: false };
    }
  }

  // Hidden [open:<app>] / [play:<query>] tag on her reply: the same paths a typed order takes,
  // without her generic "opening X" line (she already answered in her own words). The closed list
  // of every other action lives in mood-tag.js; nothing here runs anything else.
  const REPLY_MUSIC = {
    pause: 'pause',
    play: 'play',
    next: 'next',
    previous: 'previous',
    up: 'volumeUp',
    down: 'volumeDown',
    mute: 'mute',
    unmute: 'unmute',
    nowplaying: 'nowPlaying',
    open: 'open',
    start: 'start',
  };

  async function runReplyAction(action) {
    const value = String(action?.value || '').trim();
    const kind = String(action?.kind || '').toLowerCase();
    try {
      if (kind === 'open') {
        if (!value) return;
        const result = await apps().command(`abre ${value}`);
        if (result && result.ok === false) showLine(result.line, { chat: true, badge: 'APPS' });
        return;
      }
      if (kind === 'play') {
        if (!value) return;
        const parsed = parseMusicCommand(action.herSong ? 'tu canción' : `pon ${value}`, {
          herSong: config.load().music?.herSong,
        });
        if (!parsed) return;
        const result = await getMusic().command(parsed);
        if (!result?.ok) showLine(result?.error || say('No pude poner esa música.', "I couldn't play that music."), { chat: true, badge: 'MUSIC' });
        return;
      }
      if (kind === 'remind') {
        const at = Date.parse(String(action?.at || ''));
        if (!Number.isFinite(at)) return;
        // she already answered in her own words: the resolved time is shown, not spoken over her
        goReminderCreate({
          at,
          text: value,
          noticeMin: Number(action?.noticeMin) || 0,
        }, { chat: true, say: false });
        return;
      }
      if (kind === 'sleep') return goSleepReply({ chat: false });
      if (kind === 'wake') return goWakeReply({ chat: false });
      if (kind === 'minimize') return await getSystemFlow().command('minimiza todo');
      if (kind === 'lock') return await getSystemFlow().command('bloquea la pc');
      if (kind === 'mic') return goMicReply(value === 'on', { chat: false });
      if (kind === 'forget') return goForgetReply({ chat: false });
      if (kind === 'clip') return goClipReply({ chat: false });
      if (kind === 'quit') return askQuit({ chat: true });
      if (kind === 'music') {
        const parsed = REPLY_MUSIC[value];
        if (!parsed) return;
        const result = await getMusic().command({ action: parsed });
        if (!result?.ok) showLine(result?.error || say('No pude hacer eso con la música.', "I couldn't do that with the music."), { chat: true, badge: 'MUSIC' });
        return;
      }
      if (kind === 'volume' || kind === 'settings' || kind === 'theme' || kind === 'snip' || kind === 'window' || kind === 'files') {
        const result = await pcActions.run(
          (kind === 'window' || kind === 'files') ? action : { kind, value },
          { openExternal: (url) => shell.openExternal(url), apps: allApps(), lang: speechLang() },
        );
        logEvent(
          voiceLogPath(),
          `[capri] pc ${kind}:${value || ''} ${result?.ok ? 'ok' : `failed: ${result?.line || '?'}`}`,
        );
        // she already answered in character; only a friendly line when the PC action failed
        // (files list is spoken by her tag reply; show the list if she omitted details)
        if (result?.ok === false && result.line) {
          showLine(result.line, { chat: true, badge: 'PC' });
        } else if (kind === 'files' && result?.ok && result.hits?.length > 1 && result.line) {
          showLine(result.line, { chat: true, badge: 'PC' });
        }
      }
      // [info:…] is allowlisted for the prompt/parser; facts for answers come via turnExtras.contextSnippet
    } catch (err) {
      logEvent(voiceLogPath(), `[capri] reply action ${kind} failed: ${err.message}`);
    }
  }

  function goSleepReply({ chat = true } = {}) {
    const line = pickLine('dormir');
    const spoken = Boolean(speakLine(line));
    followUp.reply('', {}); // off to sleep: no listening for an answer
    showLine(line, { chat, badge: 'SLEEP' });
    goodnight.start({ spoken, line }); // folds once she has said it
    return { ok: true };
  }

  function goWakeReply({ chat = true } = {}) {
    goodnight.cancel();
    commandReply('despertar', { chat, badge: 'WAKE' });
    sendCommand('wake');
    return { ok: true };
  }

  function goForgetReply({ chat = true } = {}) {
    getLlm().reset();
    commandReply('olvidar', { chat, badge: 'MEM' });
    return { ok: true };
  }

  // "llamame Mati" / the name field in Ajustes › Comportamiento
  function goNameReply(name, { chat = true } = {}) {
    updateConfig({ userName: name });
    return { ok: true, line: announce(fillLine(pickLine('nombre'), { nombre: name }), { chat, badge: 'NOMBRE' }) };
  }

  // "¿qué hay de nuevo?": the current version's lines, no model
  function goWhatsNewReply({ chat = true } = {}) {
    const lines = notesFor(app.getVersion(), undefined, speechLang());
    return {
      ok: true,
      line: lines
        ? announce(lines.join(' '), { chat, badge: 'NUEVO' })
        : commandReply('sinNovedades', { chat, badge: 'NUEVO' }),
    };
  }

  // "¿qué sabés hacer?": the features that still exist, short and spoken, no model
  function goAbilitiesReply({ chat = true } = {}) {
    const lines = abilitiesLines(config.load().skills, speechLang());
    const line = lines.length
      ? say(`Puedo hacer esto: ${lines.join(' ')}`, `I can do this: ${lines.join(' ')}`)
      : say('Todavía no tengo comandos cargados, choom.', "I don't have any commands loaded yet, choom.");
    return { ok: true, line: announce(line, { chat, badge: 'CAPRI' }) };
  }

  // "buscame X en Google/Spotify": open the search page. No scraping, no reading results.
  async function goSearchReply(order, { chat = true } = {}) {
    if (!order.query) {
      return { ok: true, line: announce(say('¿Qué querés buscar?', 'What do you want me to search?'), { chat, badge: 'BUSCAR' }) };
    }
    try {
      if (order.target === 'spotify') {
        // same URI the music player uses; the web page is the fallback when the app is missing
        try {
          await shell.openExternal(`spotify:search:${order.query}`);
        } catch {
          await shell.openExternal(searchUrl('spotify', order.query));
        }
      } else {
        await shell.openExternal(searchUrl('google', order.query));
      }
    } catch {
      showLine(say('No pude abrir la búsqueda.', "I couldn't open the search."), { chat, badge: 'BUSCAR' });
      return { ok: false };
    }
    const where = order.target === 'spotify' ? 'Spotify' : 'Google';
    return { ok: true, line: announce(say(`Busco «${order.query}» en ${where}.`, `Searching "${order.query}" on ${where}.`), { chat, badge: 'BUSCAR' }) };
  }

  function goMicReply(on, { chat = true } = {}) {
    updateConfig({ voice: { enabled: Boolean(on) } });
    commandReply(on ? 'unmute' : 'mute', { chat, badge: 'MIC' });
    return { ok: true };
  }

  const GAME_BAR_CLIP_HOTKEY = 'Win+Alt+G';

  function clipFailLine(error) {
    if (!hasNvidiaGpu()) {
      return say(
        `No pude disparar Xbox Game Bar (Win+Alt+G). Activá la grabación en segundo plano en Windows.${error ? ` (${error})` : ''}`,
        `I couldn't trigger Xbox Game Bar (Win+Alt+G). Turn on background recording in Windows.${error ? ` (${error})` : ''}`,
      );
    }
    return say(
      `No pude disparar el atajo del clip. Revisá NVIDIA o el atajo en config.${error ? ` (${error})` : ''}`,
      `I couldn't trigger the clip shortcut. Check NVIDIA or the shortcut in settings.${error ? ` (${error})` : ''}`,
    );
  }

  function goFixReply(order, { chat = true } = {}) {
    const opts = { chat, badge: 'OÍDO' };
    if (order.action === 'remove') {
      const { removed } = dropFix(order.heard);
      const heard = removed?.heard || order.heard;
      return { ok: Boolean(removed), line: announce(fillLine(pickLine(removed ? 'olvidarCorreccion' : 'sinCorreccion'), { heard }), opts) };
    }
    const { fix, updated } = saveFix(order.heard, order.meant);
    if (!fix) return { ok: false };
    return { ok: true, line: announce(fillLine(pickLine(updated ? 'corregirOtraVez' : 'corregir'), fix), opts) };
  }

  async function goClipReply({ chat = true } = {}) {
    const cfg = config.load();
    const hotkey = hasNvidiaGpu()
      ? (cfg.clips?.saveHotkey || 'Alt+F10')
      : GAME_BAR_CLIP_HOTKEY;
    const result = await saveClip(hotkey);
    if (result.ok) commandReply('clip', { chat, badge: 'CLIP' });
    else announce(clipFailLine(result.error), { chat, badge: 'CLIP' });
    return { ok: result.ok };
  }

  // -- timers and reminders -------------------------------------------------------------------
  // Direct "timer 10 minutos", or her hidden [remind:<ISO>|<text>] tag for real dates. The file lives
  // next to config.json; reminders.js checks it every few seconds, so a long wait is just data.

  function reminderWhen(at) {
    const cfg = config.load();
    return formatWhen(at, {
      timeZone: cfg.timeZone,
      timeFormat: normalizeTimeFormat(cfg.timeFormat),
      lang: speechLang(),
    });
  }

  // Event clock first; when there is advance notice, also name the fire time.
  function reminderLabel(item) {
    const fireAt = Number(item?.at);
    const eventAt = Number(item?.eventAt);
    const noticeMin = Number(item?.noticeMin) || 0;
    if (Number.isFinite(eventAt) && noticeMin > 0 && eventAt !== fireAt) {
      return `${reminderWhen(eventAt)} · ${say('aviso', 'notice')} ${reminderWhen(fireAt)}`;
    }
    return reminderWhen(Number.isFinite(eventAt) ? eventAt : fireAt);
  }

  function applyReminderEventMove(item, eventAt) {
    const noticeMin = Number(item?.noticeMin) || 0;
    if (Number.isFinite(Number(item?.eventAt)) && noticeMin > 0) {
      const resolved = resolveFireAt(eventAt, noticeMin);
      if (!resolved) return null;
      return getReminders()?.update?.(item.id, {
        eventAt: resolved.eventAt,
        at: resolved.at,
        noticeMin,
      });
    }
    return getReminders()?.update?.(item.id, { at: eventAt });
  }

  function refreshSettingsMenu() {
    if (!getSettingsWindow() || getSettingsWindow().isDestroyed()) return;
    try { getSettingsWindow().webContents.send('settings:refresh'); } catch { /* closed */ }
  }

  async function weatherFallbackLine(line) {
    if (!getWeather() || !isWeatherOrHolidayQuestion(line)) return null;
    try {
      return await getWeather().answerDirect(line, {
        place: config.load().weatherPlace,
        timeZone: config.load().timeZone,
      });
    } catch {
      return null;
    }
  }

  function goReminderCreate(order, { chat = true, say = true } = {}) {
    const noticeMin = Math.max(0, Number(order.noticeMin) || 0);
    const eventAt = Number(order.eventAt) || Number(order.at);
    const resolved = noticeMin > 0 ? resolveFireAt(eventAt, noticeMin) : { at: Number(order.at), eventAt, noticeMin: 0 };
    if (!resolved || !Number.isFinite(resolved.at)) {
      const line = say('No entendí a qué hora te lo recuerdo.', "I didn't understand what time to remind you.");
      showLine(line, { chat, badge: 'RECORDATORIO' });
      return { ok: false, line };
    }
    const created = getReminders()?.add({
      at: resolved.at,
      text: order.text,
      fixed: !order.minutes,
      eventAt: noticeMin > 0 ? resolved.eventAt : undefined,
      noticeMin: noticeMin > 0 ? noticeMin : undefined,
    });
    if (!created) {
      const line = say('No entendí a qué hora te lo recuerdo.', "I didn't understand what time to remind you.");
      showLine(line, { chat, badge: 'RECORDATORIO' });
      return { ok: false, line };
    }
    let line = fillLine(pickLine('recordatorioListo'), { when: reminderLabel(created) });
    if (noticeMin > 0) {
      const whenEvent = reminderWhen(resolved.eventAt);
      const whenFire = reminderWhen(created.at);
      const ahead = durationText(noticeMin, speechLang());
      line = say(
        `Listo: el evento es ${whenEvent}, te aviso ${ahead} antes (${whenFire}).`,
        `Done: the event is ${whenEvent}, I'll warn you ${ahead} before (${whenFire}).`,
      );
    }
    if (created.fixed) {
      line += say(' Decime «agregalo a mi calendario» si lo querés en Google Calendar.', ' Say "add it to my calendar" if you want it on Google Calendar.');
    }
    if (say) {
      const spoken = Boolean(speakLine(line));
      followUp.reply(line, { spoken });
    }
    showLine(line, { chat, badge: 'RECORDATORIO' });
    refreshSettingsMenu();
    return { ok: true, line };
  }

  function goReminderReply(order, { chat = true } = {}) {
    if (order.action === 'create') return goReminderCreate(order, { chat });
    if (order.action === 'list') {
      const pending = getReminders()?.list() || [];
      const bits = pending.map((item) => `${reminderLabel(item)}: ${item.text}`).join(' · ');
      const line = pending.length
        ? say(
          `Tenés ${pending.length} recordatorio${pending.length === 1 ? '' : 's'}: ${bits}`,
          `You have ${pending.length} reminder${pending.length === 1 ? '' : 's'}: ${bits}`,
        )
        : say('No tenés recordatorios pendientes.', 'You have no pending reminders.');
      return { ok: true, line: announce(line, { chat, badge: 'RECORDATORIO' }) };
    }
    if (order.action === 'move') {
      const zone = config.load().timeZone;
      const hits = getReminders()?.matches?.(order.match, { timeZone: zone }) || [];
      if (!hits.length) {
        const line = order.match
          ? say(`No encontré un recordatorio de «${order.match}».`, `I couldn't find a reminder for "${order.match}".`)
          : say('No tenía recordatorios para mover.', 'I had no reminders to move.');
        return { ok: true, line: announce(line, { chat, badge: 'RECORDATORIO' }) };
      }
      if (hits.length > 1) {
        const which = hits.map((item) => `${reminderLabel(item)}: ${item.text}`).join(' · ');
        const line = say(`¿Cuál de estos? ${which}`, `Which of these? ${which}`);
        return { ok: true, line: announce(line, { chat, badge: 'RECORDATORIO' }) };
      }
      const hit = hits[0];
      const baseAt = Number(hit.eventAt) || hit.at;
      const eventAt = (order.destSaid
        && (parseMoveTarget(order.destSaid, { timeZone: zone, baseAt })
          || parseMoveTarget(`a ${order.destSaid}`, { timeZone: zone, baseAt })))
        || order.at;
      const done = applyReminderEventMove(hit, eventAt);
      refreshSettingsMenu();
      const line = done
        ? say(`Listo, lo pasé a ${reminderLabel(done)}: ${done.text}.`, `Done, I moved it to ${reminderLabel(done)}: ${done.text}.`)
        : say('No pude mover ese recordatorio.', "I couldn't move that reminder.");
      return { ok: true, line: announce(line, { chat, badge: 'RECORDATORIO' }) };
    }
    if (order.action === 'calendar') {
      const fixed = (getReminders()?.list() || []).filter((item) => item.fixed);
      const hits = order.match
        ? findMatches(fixed, order.match, { timeZone: config.load().timeZone })
        : fixed;
      const hit = hits[hits.length - 1]; // list()/findMatches sort by time: the latest one
      if (!hit) {
        const line = say('Para eso necesito un recordatorio con fecha y hora, no un timer.', 'For that I need a reminder with a date and time, not a timer.');
        return { ok: true, line: announce(line, { chat, badge: 'CALENDARIO' }) };
      }
      shell.openExternal(calendarUrl(hit));
      const line = say(`Listo, abrí Google Calendar con «${hit.text}».`, `Done, I opened Google Calendar with "${hit.text}".`);
      return { ok: true, line: announce(line, { chat, badge: 'CALENDARIO' }) };
    }
    if (order.action === 'cancel') {
      if (order.all) {
        const count = getReminders()?.cancelAll() || 0;
        refreshSettingsMenu();
        const line = count
          ? say(`Listo, cancelé ${count} recordatorio${count === 1 ? '' : 's'}.`, `Done, I cancelled ${count} reminder${count === 1 ? '' : 's'}.`)
          : say('No tenía recordatorios para cancelar.', 'I had no reminders to cancel.');
        return { ok: true, line: announce(line, { chat, badge: 'RECORDATORIO' }) };
      }
      const hits = order.match
        ? (getReminders()?.matches?.(order.match, { timeZone: config.load().timeZone }) || [])
        : [];
      if (order.match && hits.length > 1) {
        const which = hits.map((item) => `${reminderLabel(item)}: ${item.text}`).join(' · ');
        const line = say(`¿Cuál cancelo? ${which}`, `Which one should I cancel? ${which}`);
        return { ok: true, line: announce(line, { chat, badge: 'RECORDATORIO' }) };
      }
      const done = hits.length === 1
        ? getReminders()?.remove?.(hits[0].id)
        : getReminders()?.cancelOne(order.match);
      refreshSettingsMenu();
      const line = done
        ? say(`Listo, cancelé este recordatorio: ${done.text}.`, `Done, I cancelled this reminder: ${done.text}.`)
        : order.match
          ? say(`No encontré un recordatorio de «${order.match}».`, `I couldn't find a reminder for "${order.match}".`)
          : say('No tenía recordatorios para cancelar.', 'I had no reminders to cancel.');
      return { ok: true, line: announce(line, { chat, badge: 'RECORDATORIO' }) };
    }
    return null;
  }

  return {
    MUSIC_LINE,
    pcReply,
    musicReply,
    runReplyAction,
    goSleepReply,
    goWakeReply,
    goForgetReply,
    goNameReply,
    goWhatsNewReply,
    goAbilitiesReply,
    goSearchReply,
    goMicReply,
    GAME_BAR_CLIP_HOTKEY,
    goFixReply,
    goClipReply,
    reminderLabel,
    applyReminderEventMove,
    refreshSettingsMenu,
    weatherFallbackLine,
    goReminderCreate,
    goReminderReply,
  };
}

module.exports = { createReplies };
