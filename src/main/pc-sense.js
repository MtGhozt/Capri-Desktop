'use strict';

// Sentir la PC: ambient hardware awareness. A light poll (no LLM, nothing leaves the PC) spots
// a device plugged or unplugged, the charger, sustained high CPU and low battery, and says one
// short Spanish line per category with a cooldown so she never nags. Paused while a game /
// No molestar is on, while she is DORMANT or busy talking, and when the pcSense skill is off.

const os = require('node:os');
const { execFile } = require('node:child_process');

const POLL_MS = 20_000;         // tick: CPU via os.cpus() only (no subprocess)
const DEVICE_POLL_MS = 60_000;  // devices + battery via PowerShell, at most this often
const PS_TIMEOUT_MS = 5_000;
const CPU_HIGH = 90;      // % of all cores
const CPU_POLLS = 2;      // this many polls in a row above CPU_HIGH
const BATTERY_LOW = 15;   // % while on battery
const COOLDOWN_MS = {
  device: 10 * 60_000,
  charger: 10 * 60_000,
  cpu: 30 * 60_000,
  battery: 30 * 60_000,
};
// Win32_Battery.BatteryStatus: on AC / charging (same set pc-actions uses for "cargando")
const CHARGING = [2, 3, 6, 7, 8, 9];

// One PowerShell call: present audio / phone / camera / controller endpoints + the battery.
// Runs at low priority; the CIM filter is evaluated by WMI (no full PnP scan in PowerShell).
const PS_READ = [
  "[Diagnostics.Process]::GetCurrentProcess().PriorityClass='BelowNormal'",
  "$d=@(Get-CimInstance Win32_PnPEntity -Filter \"Status='OK' AND (PNPClass='AudioEndpoint' OR PNPClass='WPD' OR PNPClass='Camera' OR PNPClass='XboxComposite' OR PNPClass='XnaComposite' OR (PNPClass='HIDClass' AND (Name LIKE '%controller%' OR Name LIKE '%gamepad%' OR Name LIKE '%juego%' OR Name LIKE '%mando%' OR Name LIKE '%xbox%' OR Name LIKE '%dualsense%' OR Name LIKE '%dualshock%')))\" | ForEach-Object { $_.Name } | Where-Object { $_ } | Sort-Object -Unique)",
  '$b=Get-CimInstance Win32_Battery | Select-Object -First 1 EstimatedChargeRemaining, BatteryStatus',
  '@{ devices = $d; battery = $b } | ConvertTo-Json -Compress -Depth 3',
].join('; ');

/** PowerShell JSON → { devices: string[], battery: { pct, charging } | null }, or null if unreadable. */
function parseSnapshot(raw) {
  let data;
  try { data = JSON.parse(String(raw || '').trim()); } catch { return null; }
  if (!data || typeof data !== 'object') return null;
  const devices = [].concat(data.devices ?? []).map((name) => String(name).trim()).filter(Boolean);
  const row = Array.isArray(data.battery) ? data.battery[0] : data.battery;
  const pct = Number(row?.EstimatedChargeRemaining);
  const battery = row && Number.isFinite(pct)
    ? { pct: Math.round(pct), charging: CHARGING.includes(Number(row.BatteryStatus)) }
    : null;
  return { devices, battery };
}

/** Busy share (0–100) of all cores between two os.cpus() readings, or null with no baseline. */
function cpuPercent(prev, cur) {
  if (!Array.isArray(prev) || !Array.isArray(cur) || !prev.length || prev.length !== cur.length) return null;
  let busy = 0;
  let total = 0;
  for (let i = 0; i < cur.length; i += 1) {
    const a = prev[i].times;
    const b = cur[i].times;
    const all = Object.keys(b).reduce((sum, key) => sum + (b[key] - (a[key] || 0)), 0);
    busy += all - (b.idle - a.idle);
    total += all;
  }
  return total > 0 ? Math.max(0, Math.min(100, (busy / total) * 100)) : null;
}

/** Device / charger changes between two snapshots. No previous snapshot, no events. */
function diffSnapshots(prev, cur) {
  if (!prev || !cur) return [];
  const events = [];
  const before = new Set(prev.devices);
  const now = new Set(cur.devices);
  for (const name of cur.devices) if (!before.has(name)) events.push({ category: 'device', kind: 'added', name });
  for (const name of prev.devices) if (!now.has(name)) events.push({ category: 'device', kind: 'removed', name });
  if (prev.battery && cur.battery && prev.battery.charging !== cur.battery.charging) {
    events.push({ category: 'charger', kind: cur.battery.charging ? 'plugged' : 'unplugged' });
  }
  return events;
}

/**
 * One poll: `state` = { prev, highPolls }. Returns the new state and every event it noticed
 * (cooldowns are applied afterwards). `snap.cpu` is a percentage or null.
 */
function senseStep(state, snap) {
  const events = diffSnapshots(state?.prev, snap);
  const highPolls = Number.isFinite(snap.cpu) && snap.cpu > CPU_HIGH ? (state?.highPolls || 0) + 1 : 0;
  if (highPolls >= CPU_POLLS) events.push({ category: 'cpu', kind: 'high', pct: Math.round(snap.cpu) });
  if (snap.battery && !snap.battery.charging && snap.battery.pct < BATTERY_LOW) {
    events.push({ category: 'battery', kind: 'low', pct: snap.battery.pct });
  }
  return { state: { prev: { devices: snap.devices, battery: snap.battery }, highPolls }, events };
}

/** The first event whose category is out of cooldown, and the updated `lastAt` map. */
function pickReaction(events, lastAt, now, cooldowns = COOLDOWN_MS) {
  for (const event of events) {
    const wait = cooldowns[event.category] ?? 0;
    if (now - (lastAt[event.category] || 0) >= wait) {
      return { event, lastAt: { ...lastAt, [event.category]: now } };
    }
  }
  return { event: null, lastAt };
}

/** She only senses when it is on and nothing makes a remark rude. */
function canSense({ enabled = true, skill = true, gameActive = false, asleep = false } = {}) {
  return Boolean(enabled && skill && !gameActive && !asleep);
}

const DEVICE_KIND = [
  [/head|auricular|audifon|earbud|airpod|buds|headset/i, 'unos auriculares', 'headphones'],
  [/controller|gamepad|mando|xbox|xna|juego|dualsense|dualshock/i, 'un control', 'a controller'],
  [/phone|iphone|android|galaxy|pixel|celular/i, 'un celu', 'a phone'],
  [/camera|webcam|c[áa]mara/i, 'una cámara', 'a camera'],
  [/speaker|parlante|altavoz|bocina/i, 'unos parlantes', 'speakers'],
];

function deviceLabel(name) {
  const en = require('./speech-lang').resolvedSpeechLang() === 'en';
  const hit = DEVICE_KIND.find(([re]) => re.test(name));
  if (!hit) return en ? 'a device' : 'un dispositivo';
  return en ? hit[2] : hit[1];
}

const LINES = {
  es: {
    'device.added': ['Ey, conectaste {what}.', 'Detecté {what} nuevo.', 'Listo, ya veo {what}.'],
    'device.removed': ['Ahí desconectaste {what}.', 'Se fue {what}.', 'Ya no veo {what}.'],
    'charger.plugged': ['Cargador enchufado.', 'Ahí está la corriente, a cargar.'],
    'charger.unplugged': ['Sin cargador: ahora vamos a batería.', 'Desenchufaste el cargador.'],
    'cpu.high': ['Algo está matando el procesador ({pct}%).', 'El CPU anda al {pct}% hace rato.'],
    'battery.low': ['Queda {pct}% de batería, enchufá el cargador.', 'Batería en {pct}%: andá buscando el cargador.'],
  },
  en: {
    'device.added': ['Hey, you plugged in {what}.', 'I noticed new {what}.', 'Okay, I see {what}.'],
    'device.removed': ['You unplugged {what}.', '{what} left.', "I don't see {what} anymore."],
    'charger.plugged': ['Charger plugged in.', "There's power, time to charge."],
    'charger.unplugged': ['No charger: we are on battery now.', 'You unplugged the charger.'],
    'cpu.high': ['Something is hammering the processor ({pct}%).', 'The CPU has been at {pct}% for a while.'],
    'battery.low': ['{pct}% battery left, plug in the charger.', 'Battery at {pct}%: go find the charger.'],
  },
};

function lineFor(event, rand = Math.random) {
  const pack = require('./speech-lang').resolvedSpeechLang() === 'en' ? LINES.en : LINES.es;
  const pool = pack[`${event.category}.${event.kind}`];
  if (!pool) return '';
  const line = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
  return line.replace('{what}', deviceLabel(event.name || '')).replace('{pct}', String(event.pct ?? ''));
}

/** The real read: PowerShell for devices + battery. Null if it fails or times out. */
function readDevices({ execFileImpl = execFile } = {}) {
  return new Promise((resolve) => {
    execFileImpl(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', PS_READ],
      { windowsHide: true, timeout: PS_TIMEOUT_MS, encoding: 'utf8' },
      (err, out) => resolve(err ? null : parseSnapshot(out)),
    );
  });
}

function createPcSense({
  readDevices: readDev = readDevices,  // () => { devices, battery } | null, every deviceMs
  readCpus = () => os.cpus(),          // pure Node, every tick
  gate,                       // () => canSense inputs; paused when it says no
  onReact,                    // (line, event) => void
  busy = () => false,         // talking / thinking: skip the line, keep the baseline
  now = Date.now,
  rand = Math.random,
  intervalMs = POLL_MS,
  deviceMs = DEVICE_POLL_MS,
  setTimer = setInterval,
  clearTimer = clearInterval,
  cooldowns = COOLDOWN_MS,
} = {}) {
  let state = { prev: null, highPolls: 0 };
  let lastAt = {};
  let cpus = null;
  let dev = null;            // last devices + battery read
  let devAt = -Infinity;
  let timer = null;
  let running = false;       // also skips a tick while a slow PowerShell poll is still running

  async function tick() {
    if (running) return;
    if (!canSense(gate())) {
      state = { prev: null, highPolls: 0 }; // what changed while paused is not news afterwards
      cpus = null;
      dev = null;
      devAt = -Infinity;
      return;
    }
    running = true;
    try {
      const curCpus = readCpus();
      const cpu = cpuPercent(cpus, curCpus);
      cpus = curCpus;
      if (now() - devAt >= deviceMs) {
        devAt = now();
        dev = (await readDev()) || dev;
      }
      if (!dev) return;
      const step = senseStep(state, { ...dev, cpu });
      state = step.state;
      if (!step.events.length || busy()) return;
      const pick = pickReaction(step.events, lastAt, now(), cooldowns);
      lastAt = pick.lastAt;
      if (pick.event) onReact(lineFor(pick.event, rand), pick.event);
    } finally {
      running = false;
    }
  }

  return {
    start() {
      if (timer) return;
      timer = setTimer(() => { tick().catch(() => {}); }, intervalMs);
      timer?.unref?.();
    },
    stop() {
      if (timer) clearTimer(timer);
      timer = null;
    },
    tick,
  };
}

// main.js wiring: her real state and voice in, a bubble + spoken line out.
function wirePcSense({ config, state, isGameActive, sendCommand, speakLine, log, ...rest }) {
  return createPcSense({
    gate: () => ({
      skill: config.load().skills?.pcSense !== false,
      gameActive: isGameActive(), // a game or manual No molestar
      asleep: Boolean(state.overlayFolded),
    }),
    busy: () => Boolean(state.voiceTalking || state.llmBusy || state.ttsLoading),
    onReact: (line, event) => {
      log?.(`pc-sense ${event.category}.${event.kind}`);
      speakLine(line);
      sendCommand('line', { badge: 'PC', text: line });
    },
    ...rest,
  });
}

module.exports = {
  wirePcSense,
  POLL_MS, DEVICE_POLL_MS, CPU_HIGH, CPU_POLLS, BATTERY_LOW, COOLDOWN_MS,
  parseSnapshot, cpuPercent, diffSnapshots, senseStep, pickReaction, canSense, lineFor,
  readDevices, createPcSense,
};
