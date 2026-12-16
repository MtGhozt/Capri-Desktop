'use strict';

// Offline PC quick actions (no LLM): diagnostics (slow PC, internet, startup apps), safe fixes
// (lost window, brightness, Bluetooth/Sound settings) and two things that change the system
// (clean temp + recycle bin, winget upgrade), which ALWAYS wait for a "sí" (app-confirm flow).
// Parsing and formatting are pure; the real Windows work is injected as `run` (see quick-run.js).

const { normalizeCommandText } = require('./command-text');
const { createConfirm } = require('./app-confirm');

const ORDERS = [
  ['topProcesses', /^(?:por que )?(?:(?:esta|anda|va) (?:tan |muy )?(?:lent[ao]|trabad[ao]) (?:mi |la |el )?(?:pc|compu|computadora|maquina)|(?:mi |la )?(?:pc|compu|computadora|maquina) (?:esta|anda|va) (?:tan |muy )?(?:lent[ao]|trabad[ao]))$/],
  ['topProcesses', /^(?:que|quien) (?:esta )?consum(?:iendo|e) (?:mas|todo)(?: (?:recursos|ram|memoria|cpu|procesador))?$/],
  ['internet', /^(?:no me (?:anda|funciona|va|carga) (?:el |la )?(?:internet|wifi|wi fi|red|conexion)|no (?:anda|funciona|hay|tengo) (?:el |la )?(?:internet|wifi|wi fi|conexion)|(?:se cayo|esta caido) (?:el |la )?(?:internet|wifi|wi fi|conexion)|(?:revisa|chequea|verifica|proba|checa)(?:me)? (?:el |la |mi )?(?:internet|wifi|wi fi|red|conexion))$/],
  ['startup', /^(?:que se abre al iniciar(?: windows| la pc| la compu)?|(?:apps|aplicaciones|programas) de inicio|que (?:apps|programas|aplicaciones) (?:se abren|arrancan|inician) al (?:iniciar|arrancar|prender)(?: windows| la pc)?|que arranca con (?:windows|la pc))$/],
  ['offscreen', /^(?:(?:trae|traeme|traer|recupera|rescata)(?:me)? (?:la |las |esa )?)?ventanas? (?:perdidas?|fuera de (?:la )?pantalla)$/],
  ['cleanup', /^(?:libera(?:me)? espacio(?: en (?:el )?disco)?|limpia(?:me)? (?:los |mis )?(?:temporales|archivos temporales|temp))$/],
  ['winget', /^actualiza(?:me)? (?:mis |las |todas las )?(?:apps|aplicaciones|programas)$/],
  ['topProcesses', /^(?:why(?: is| s) (?:my |the )?(?:pc|computer)(?: so| very)? slow|(?:my |the )?(?:pc|computer) is(?: so| very)? slow)$/],
  ['topProcesses', /^(?:what(?: is| s)? using(?: the most| all)?(?: resources| ram| memory| cpu)?|who(?: is| s) using(?: the most| all)(?: resources| ram| memory| cpu)?)$/],
  ['internet', /^(?:(?:the |my )?(?:internet|wifi|wi fi|connection) (?:is )?(?:not working|down|isn t working)|no (?:internet|wifi|wi fi)|check (?:the |my )?(?:internet|wifi|wi fi|connection|network))$/],
  ['startup', /^(?:what starts with windows|startup apps|what apps start with windows)$/],
  ['offscreen', /^(?:lost windows|windows off (?:the )?screen|bring back (?:the )?lost windows?)$/],
  ['cleanup', /^(?:free up (?:disk )?space|clean(?: up)? (?:the )?(?:temp|temporary) files)$/],
  ['winget', /^(?:update (?:my |the |all (?:my )?)?(?:apps|applications|programs))$/],
];

const BRIGHT_UP = /^(?:(?:sube|subi|aumenta)(?:le)?(?: el)? brillo(?: de la pantalla)?|mas brillo|(?:turn |crank )?up (?:the )?brightness|more brightness|brighter)$/;
const BRIGHT_DOWN = /^(?:(?:baja|bajale|reduce)(?: el)? brillo(?: de la pantalla)?|menos brillo|(?:turn )?down (?:the )?brightness|less brightness|dimmer)$/;
const BRIGHT_SET = /^(?:(?:pon(?:e|me|eme)? )?(?:el )?brillo(?: a| al| en)?|(?:set |put )?(?:the )?brightness(?: to| at)?) (\d{1,3})$/;
const SETTINGS_OPEN = /^(?:abri|abre|abrime|abreme|mostrame|muestrame|open|show) (?:la |el |los |las |the |my )?(?:(?:configuracion|ajustes|panel|opciones|settings) (?:de |del |for )?(?:la |the )?)?(bluetooth|salida de sonido|salida de audio|sonido|audio|sound(?: settings)?)$/;
const SETTINGS_URI = { bluetooth: 'ms-settings:bluetooth', sound: 'ms-settings:sound', startup: 'ms-settings:startupapps', display: 'ms-settings:display' };

/** { kind, … } for a quick action phrase, or null (it's for another command or the model). */
function parseQuickCommand(text) {
  const n = normalizeCommandText(text).replace(/\s+(?:por favor|porfa|plis|please)$/, '').trim();
  if (!n) return null;
  for (const [kind, re] of ORDERS) if (re.test(n)) return { kind };
  if (BRIGHT_UP.test(n)) return { kind: 'brightness', mode: 'up' };
  if (BRIGHT_DOWN.test(n)) return { kind: 'brightness', mode: 'down' };
  const set = BRIGHT_SET.exec(n);
  if (set && Number(set[1]) <= 100) return { kind: 'brightness', mode: 'set', value: Number(set[1]) };
  const open = SETTINGS_OPEN.exec(n);
  if (open) return { kind: 'settings', page: open[1] === 'bluetooth' ? 'bluetooth' : 'sound' };
  return null;
}

// ---- formatting (spoken; lang es unless the caller says en) ----

function tongue(lang) {
  return (typeof lang === 'function' ? lang() : lang) === 'en' ? 'en' : 'es';
}

function joinList(items, lang = 'es') {
  const conj = tongue(lang) === 'en' ? 'and' : 'y';
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${conj} ${items[items.length - 1]}`;
}

function formatBytes(n, lang = 'es') {
  const mb = Number(n) / (1024 * 1024);
  if (mb >= 1024) {
    const gb = (mb / 1024).toFixed(1);
    return `${tongue(lang) === 'en' ? gb : gb.replace('.', ',')} GB`;
  }
  return `${Math.max(0, Math.round(mb))} MB`;
}

const pretty = (name) => String(name || '?').replace(/\.exe$/i, '').replace(/^./, (c) => c.toUpperCase());

/** Perf-counter rows ({ n: "chrome#3", c: cpu% of one core, m: private bytes }) → one entry per
 * program, sorted by RAM. `cores` turns per-core % into whole-PC %. */
function aggregateProcesses(rows, cores = 1) {
  const by = new Map();
  for (const r of Array.isArray(rows) ? rows : []) {
    const name = String(r?.n || '').replace(/#\d+$/, '');
    if (!name || /^(?:idle|_total|system idle process|memory compression|registry)$/i.test(name)) continue;
    const e = by.get(name.toLowerCase()) || { name: pretty(name), cpu: 0, ram: 0 };
    e.cpu += (Number(r.c) || 0) / Math.max(1, cores);
    e.ram += Number(r.m) || 0;
    by.set(name.toLowerCase(), e);
  }
  return [...by.values()].sort((a, b) => b.ram - a.ram);
}

/** Top 3 by CPU when something is really burning it (≥ 30%), else top 3 by RAM. */
function formatTopProcesses(list, lang = 'es') {
  const en = tongue(lang) === 'en';
  if (!list?.length) return en ? "I can't see the processes right now." : 'No pude ver los procesos ahora.';
  const byCpu = [...list].sort((a, b) => b.cpu - a.cpu).slice(0, 3);
  if (byCpu[0].cpu >= 30) {
    const bits = byCpu.map((p) => (en
      ? `${p.name} is using ${Math.round(p.cpu)}% CPU`
      : `${p.name} usa ${Math.round(p.cpu)}% de CPU`));
    return en
      ? `What's using the most CPU: ${joinList(bits, lang)}.`
      : `Lo que más CPU gasta: ${joinList(bits, lang)}.`;
  }
  const top = list.slice(0, 3);
  const bits = top.map((p) => (en
    ? `${p.name} is using ${formatBytes(p.ram, lang)} of RAM`
    : `${p.name} usa ${formatBytes(p.ram, lang)} de RAM`));
  return en
    ? `What's using the most RAM: ${joinList(bits, lang)}.`
    : `Lo que más RAM ocupa: ${joinList(bits, lang)}.`;
}

/** probes: { adapter(), gateway() -> ip|null, ping(ip), dns(), https() } (each may be async).
 * → 'wifi' | 'router' | 'dns' | 'web' | 'ok'. A router that ignores ping but lets DNS and HTTPS
 * through is fine ("ok"). */
async function diagnoseInternet(probes) {
  const attempt = async (fn, ...args) => {
    try { return Boolean(await fn(...args)); } catch { return false; }
  };
  if (!await attempt(probes.adapter)) return 'wifi';
  let gw = null;
  try { gw = await probes.gateway(); } catch { gw = null; }
  if (!gw) return 'wifi';
  const routerUp = await attempt(probes.ping, gw);
  const dnsUp = await attempt(probes.dns);
  const webUp = dnsUp && await attempt(probes.https);
  if (dnsUp && webUp) return 'ok';
  if (!routerUp) return 'router';
  return dnsUp ? 'web' : 'dns';
}

const INTERNET_LINES = {
  es: {
    wifi: 'No hay conexión de red: revisá que el Wi-Fi o el cable estén conectados.',
    router: 'Tengo red pero el router no responde: reinicialo o revisá el cable.',
    dns: 'El router responde pero fallan los DNS: probá reiniciar el router o cambiar el DNS.',
    web: 'Resuelvo nombres pero no llego a internet por HTTPS: puede ser tu proveedor o un firewall.',
    ok: 'Todo anda bien: la red, el router, el DNS y la web responden.',
  },
  en: {
    wifi: 'No network: check that Wi-Fi or the cable is connected.',
    router: "I have a network but the router isn't answering: restart it or check the cable.",
    dns: 'The router answers but DNS is failing: try restarting the router or changing DNS.',
    web: "Names resolve but HTTPS doesn't reach the internet: it may be your provider or a firewall.",
    ok: 'All good: the network, the router, DNS, and the web are answering.',
  },
};
const internetLine = (state, lang = 'es') => {
  const pack = INTERNET_LINES[tongue(lang)] || INTERNET_LINES.es;
  return pack[state] || pack.ok;
};

function formatStartup(names, lang = 'es') {
  const en = tongue(lang) === 'en';
  const list = [...new Set((names || []).map((s) => String(s).trim()).filter(Boolean))];
  if (!list.length) return en ? "I didn't find any startup apps turned on." : 'No encontré apps de inicio activas.';
  const shown = list.slice(0, 8);
  const extra = list.length - shown.length;
  const more = extra > 0 ? (en ? ` and ${extra} more` : ` y ${extra} más`) : '';
  return en
    ? `Startup opens ${list.length}: ${joinList(shown, lang)}${more}. Open Startup Apps settings?`
    : `Al iniciar se abren ${list.length}: ${joinList(shown, lang)}${more}. ¿Abro la configuración de Apps de inicio?`;
}

function formatOffscreen(count, lang = 'es') {
  const en = tongue(lang) === 'en';
  if (!count) return en ? 'No windows are off screen.' : 'No hay ninguna ventana fuera de pantalla.';
  if (en) return count === 1 ? 'Done, I brought 1 window back.' : `Done, I brought ${count} windows back.`;
  return count === 1 ? 'Listo, traje 1 ventana de vuelta.' : `Listo, traje ${count} ventanas de vuelta.`;
}

function nextBrightness(current, { mode, value }) {
  const base = Number.isFinite(current) ? current : 50;
  const next = mode === 'set' ? value : base + (mode === 'up' ? 10 : -10);
  return Math.min(100, Math.max(0, Math.round(next)));
}

function formatCleanupAsk({ temp, bin }, lang = 'es') {
  if (tongue(lang) === 'en') {
    return `You have ${formatBytes(temp, lang)} in temp files and ${formatBytes(bin, lang)} in the recycle bin. `
      + 'Delete the temp files and empty the recycle bin? I will not touch Documents, Desktop, or Downloads.';
  }
  return `Tenés ${formatBytes(temp)} en temporales y ${formatBytes(bin)} en la papelera. `
    + '¿Borro los temporales y vacío la papelera? No toco Documentos, Escritorio ni Descargas.';
}

/** Package names from `winget upgrade` output (first column of the table). */
function parseWingetList(out) {
  const lines = String(out || '').split(/\r?\n/);
  const sep = lines.findIndex((l) => /^-{5,}\s*$/.test(l.trim()));
  if (sep < 0) return [];
  const names = [];
  for (const raw of lines.slice(sep + 1)) {
    const l = raw.trim();
    if (!l || /^\d+\s/.test(l) || /^(?:the following|los siguientes)/i.test(l)) break;
    names.push(l.split(/\s{2,}/)[0]);
  }
  return names;
}

function formatWingetAsk(names, lang = 'es') {
  const en = tongue(lang) === 'en';
  const shown = names.slice(0, 5);
  const extra = names.length - shown.length;
  const more = extra > 0 ? (en ? ` and ${extra} more` : ` y ${extra} más`) : '';
  return en
    ? `There are ${names.length} to update: ${joinList(shown, lang)}${more}. Update them all in a visible terminal?`
    : `Hay ${names.length} para actualizar: ${joinList(shown, lang)}${more}. ¿Las actualizo todas en una terminal visible?`;
}

// ---- flow ----

// run: { processes, adapter, gateway, ping, dns, https, startup, offscreen, getBrightness,
//        setBrightness, tempSizes, cleanTemp, wingetAvailable, wingetList, wingetUpgrade }
// say(text) -> the announced line; openExternal(url); log(text)
function createQuickFlow({ run, say, openExternal = () => {}, log = () => {}, confirm = createConfirm(), lang = 'es' }) {
  const reply = (text, ok = true) => ({ ok, line: say(text) });
  const at = () => tongue(lang);
  const line = (es, en) => (at() === 'en' ? en : es);
  const guard = async (what, fn) => {
    try { return await fn(); } catch (err) {
      log(`quick ${what} failed: ${err.message}`);
      return reply(line('No pude hacer eso en la PC.', "I couldn't do that on this PC."), false);
    }
  };

  const handlers = {
    topProcesses: async () => reply(formatTopProcesses(aggregateProcesses(await run.processes(), run.cores), at())),
    internet: async () => reply(internetLine(await diagnoseInternet(run), at())),
    startup: async () => {
      const names = await run.startup();
      confirm.ask({ type: 'startup' });
      return reply(formatStartup(names, at()));
    },
    offscreen: async () => reply(formatOffscreen(await run.offscreen(), at())),
    brightness: async (order) => {
      const current = await run.getBrightness();
      if (current == null) {
        openExternal(SETTINGS_URI.display);
        return reply(line(
          'No puedo controlar el brillo de este monitor; te abro la configuración de pantalla.',
          "I can't control this monitor's brightness; opening display settings.",
        ), false);
      }
      const level = nextBrightness(current, order);
      await run.setBrightness(level);
      return reply(line(`Brillo al ${level}%.`, `Brightness at ${level}%.`));
    },
    settings: async ({ page }) => {
      openExternal(SETTINGS_URI[page]);
      return reply(page === 'bluetooth'
        ? line('Te abro Bluetooth.', 'Opening Bluetooth.')
        : line('Te abro la salida de sonido.', 'Opening sound output.'));
    },
    cleanup: async () => {
      const sizes = await run.tempSizes();
      confirm.ask({ type: 'cleanup' });
      return reply(formatCleanupAsk(sizes, at()));
    },
    winget: async () => {
      if (!await run.wingetAvailable()) return reply(line('No encuentro winget en esta PC.', "I can't find winget on this PC."), false);
      const names = parseWingetList(await run.wingetList());
      if (!names.length) return reply(line('Tus apps ya están al día.', 'Your apps are already up to date.'));
      confirm.ask({ type: 'winget' });
      return reply(formatWingetAsk(names, at()));
    },
  };

  // what a confirmed "sí" runs; nothing else ever reaches the system
  const confirmed = {
    startup: async () => {
      openExternal(SETTINGS_URI.startup);
      return reply(line('Te abro Apps de inicio.', 'Opening Startup Apps.'));
    },
    cleanup: async () => {
      const before = await run.tempSizes();
      await run.cleanTemp();
      const after = await run.tempSizes();
      const freed = Math.max(0, before.temp + before.bin - after.temp - after.bin);
      return reply(line(`Listo, liberé ${formatBytes(freed)}.`, `Done, I freed ${formatBytes(freed, 'en')}.`));
    },
    winget: async () => {
      await run.wingetUpgrade();
      return reply(line(
        'Abrí una terminal con la actualización; ahí ves el progreso.',
        'I opened a terminal with the update; the progress is in there.',
      ));
    },
  };

  return {
    get pending() { return confirm.pending; },

    /** An order from parseQuickCommand: { ok, line }. Cleanup and winget only ask here. */
    command: (order) => guard(order.kind, () => handlers[order.kind](order)),

    /** Your answer while a question waits: yes runs it, no cancels, anything else cancels and
     * returns null so the message is routed normally. */
    async answer(text) {
      const got = confirm.take(text);
      if (!got) return null;
      if (got.kind === 'yes') return guard(got.action.type, () => confirmed[got.action.type]());
      return got.explicit ? reply(line('Bueno, no hago nada.', "Okay, I won't do anything.")) : null;
    },
  };
}

module.exports = {
  parseQuickCommand, aggregateProcesses, formatTopProcesses, diagnoseInternet, internetLine, formatStartup,
  formatOffscreen, nextBrightness, formatCleanupAsk, parseWingetList, formatWingetAsk, formatBytes, createQuickFlow,
};
