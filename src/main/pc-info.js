'use strict';

// Battery, disk, RAM and local IP lines for PC commands. Spoken in the resolved lang.

const fs = require('node:fs');
const os = require('node:os');

const L = (deps, es, en) => (deps?.lang === 'en' ? en : es);

function runPs(deps) {
  return deps.powershell || require('./pc-actions').powershell;
}

function formatBytes(n) {
  const x = Number(n);
  if (!Number.isFinite(x) || x < 0) return '?';
  const gb = x / (1024 ** 3);
  if (gb >= 1) return `${gb.toFixed(gb >= 10 ? 0 : 1)} GB`;
  const mb = x / (1024 ** 2);
  return `${Math.round(mb)} MB`;
}

const NO_BATTERY = 'Esta PC es de escritorio y no tiene batería: decilo claro en una frase, no inventes porcentaje.';

function noBattery(deps) {
  return L(deps, NO_BATTERY, 'This PC is a desktop and has no battery: say that in one sentence, and do not invent a percentage.');
}

async function infoBattery(deps = {}) {
  const ps = runPs(deps);
  try {
    const out = await ps(
      'Get-CimInstance Win32_Battery | Select-Object -First 1 EstimatedChargeRemaining, BatteryStatus | ConvertTo-Json -Compress',
    );
    if (!out || out === 'null' || out === '[]') return { line: noBattery(deps) };
    const b = JSON.parse(out);
    if (!b || typeof b !== 'object' || (Array.isArray(b) && !b.length)) return { line: noBattery(deps) };
    const row = Array.isArray(b) ? b[0] : b;
    if (!row || row.EstimatedChargeRemaining == null) return { line: noBattery(deps) };
    const pct = Number(row.EstimatedChargeRemaining);
    const charging = [2, 3, 6, 7, 8, 9].includes(Number(row.BatteryStatus));
    if (!Number.isFinite(pct)) return { line: L(deps, 'No pude leer la batería.', "I couldn't read the battery.") };
    const state = charging ? L(deps, 'cargando', 'charging') : L(deps, 'en batería', 'on battery');
    return { line: `${L(deps, 'Batería', 'Battery')}: ${Math.round(pct)}% (${state}).` };
  } catch {
    return { line: L(deps, 'No pude leer la batería.', "I couldn't read the battery.") };
  }
}

async function infoDisk(deps = {}) {
  const ps = runPs(deps);
  try {
    const out = await ps(
      'Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" | Select-Object DeviceID,FreeSpace,Size | ConvertTo-Json -Compress',
    );
    if (!out) return { line: L(deps, 'No pude leer el disco.', "I couldn't read the disk.") };
    const rows = JSON.parse(out);
    const list = Array.isArray(rows) ? rows : [rows];
    const bits = list
      .map((d) => {
        const id = String(d.DeviceID || '').replace(/\\$/, '');
        const free = Number(d.FreeSpace);
        const total = Number(d.Size);
        if (!id || !Number.isFinite(free)) return null;
        const ofTotal = Number.isFinite(total) ? ` ${L(deps, 'de', 'of')} ${formatBytes(total)}` : '';
        return `${id} ${L(deps, 'libre', 'free')} ${formatBytes(free)}${ofTotal}`;
      })
      .filter(Boolean);
    if (!bits.length) return { line: L(deps, 'No pude leer el disco.', "I couldn't read the disk.") };
    return { line: `${L(deps, 'Disco', 'Disk')}: ${bits.join('; ')}.` };
  } catch {
    try {
      const drive = `${process.env.SystemDrive || 'C:'}\\`;
      const s = fs.statfsSync(drive);
      const free = s.bavail * s.bsize;
      const total = s.blocks * s.bsize;
      const id = drive.slice(0, 2);
      return {
        line: L(
          deps,
          `Disco: ${id} libre ${formatBytes(free)} de ${formatBytes(total)}.`,
          `Disk: ${id} free ${formatBytes(free)} of ${formatBytes(total)}.`,
        ),
      };
    } catch {
      return { line: L(deps, 'No pude leer el disco.', "I couldn't read the disk.") };
    }
  }
}

function infoRam(deps = {}) {
  const total = os.totalmem();
  const used = total - os.freemem();
  return {
    line: L(
      deps,
      `RAM: ${formatBytes(used)} usados de ${formatBytes(total)}.`,
      `RAM: ${formatBytes(used)} used of ${formatBytes(total)}.`,
    ),
  };
}

function infoIp(deps = {}) {
  const local = Object.entries(os.networkInterfaces())
    .filter(([name]) => !/virtual|vethernet|vmware|loopback|vbox|wsl|hyper-v|docker/i.test(name))
    .flatMap(([, list]) => list || [])
    .find((a) => {
      const fam = a.family === 4 || a.family === 'IPv4';
      return fam && !a.internal && !String(a.address).startsWith('169.254.');
    });
  return {
    line: local?.address
      ? `${L(deps, 'IP local', 'Local IP')}: ${local.address}.`
      : L(deps, 'No encontré una IP local IPv4.', "I couldn't find a local IPv4 address."),
  };
}

module.exports = { NO_BATTERY, infoBattery, infoDisk, infoRam, infoIp };
