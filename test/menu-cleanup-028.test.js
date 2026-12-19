'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
const { SETTINGS_TABS } = require('../src/renderer/js/menu.js');
const { formatDateTimeLocal, parseDateTimeLocal } = require('../src/main/reminders');
const { createWeather } = require('../src/main/weather');
const { hasNvidiaGpu } = require('../src/main/voice-install');

const menuPath = path.join(__dirname, '..', 'src', 'renderer', 'js', 'menu.js');
const menuBundle = require('./menu-source');

test('Iniciar con Windows is back in Comportamiento and reads state.login', () => {
  assert.match(menuBundle, /toggle\(m\.startup/);
  assert.match(menuBundle, /on:\s*Boolean\(state\.login\)/);
  assert.match(menuBundle, /menu\.act\('startup'/);
  const main = require('./main-source');
  assert.match(main, /case 'startup':/);
  assert.match(main, /getLoginItemSettings\(loginItemOptions\(\)\)\.openAtLogin/);
});

test('Acceso directo en Escritorio toggles the shortcut from Comportamiento', () => {
  const menu = fs.readFileSync(menuPath, 'utf8');
  assert.match(menuBundle, /toggle\(m\.deskShortcut/);
  assert.match(menuBundle, /on:\s*Boolean\(state\.deskShortcut\)/);
  assert.match(menuBundle, /menu\.act\('desktop-shortcut', on\)/);
  // the row flips at once and the menu stays open, like Iniciar con Windows
  assert.match(menuBundle, /case 'desktop-shortcut': app\.lastState\.deskShortcut = Boolean\(value\)/);
  assert.match(menuBundle, /\|\| id === 'desktop-shortcut'/);
  const main = require('./main-source');
  // state reads the .lnk; off removes it, on (and the first-run guide, no value) creates it
  assert.match(main, /deskShortcut: fs\.existsSync\(path\.join\(app\.getPath\('desktop'\), 'Capri\.lnk'\)\)/);
  assert.match(main, /case 'desktop-shortcut': \{[\s\S]{0,200}?value === false[\s\S]{0,200}?unlinkSync\(link\)/);
  assert.match(main, /shell\.writeShortcutLink\(link/);
});

test('settings tabs rename Memoria/Oído and add Recordatorios', () => {
  assert.deepEqual(SETTINGS_TABS.map((tab) => tab.id), [
    'model', 'agents', 'memory', 'hearing', 'apps', 'bubble', 'music', 'shortcuts',
    'behavior', 'reminders', 'about',
  ]);
  assert.equal(SETTINGS_TABS.find((t) => t.id === 'memory').label, 'Memoria y personalidad');
  assert.equal(SETTINGS_TABS.find((t) => t.id === 'hearing').label, 'Oído y voz');
  assert.equal(SETTINGS_TABS.find((t) => t.id === 'reminders').label, 'Recordatorios');
});

test('hasNvidiaGpu probes VRAM when available', () => {
  assert.equal(typeof hasNvidiaGpu, 'function');
  assert.equal(hasNvidiaGpu({ readVramImpl: () => null }), false);
  assert.equal(hasNvidiaGpu({ readVramImpl: () => ({ usedMiB: 1, totalMiB: 8 }) }), true);
});

test('rebuildTray is debounced on config bursts', () => {
  const main = require('./main-source');
  assert.match(main, /trayRebuildTimer/);
  assert.match(main, /setTimeout\(\(\) => \{[\s\S]*?rebuildTray\(true\);[\s\S]*?\}, 300\)/);
  assert.match(main, /rebuildTray\(true\)/);
});

test('resolvePlace reports label, notFound, or offline without inventing', async () => {
  const ok = createWeather({
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        results: [{
          name: 'Madrid', country: 'España', country_code: 'ES',
          latitude: 40.42, longitude: -3.70, timezone: 'Europe/Madrid',
        }],
      }),
    }),
  });
  assert.deepEqual(await ok.resolvePlace('Madrid'), {
    ok: true,
    label: 'Madrid, España',
    loc: {
      name: 'Madrid', country: 'España', countryCode: 'ES',
      latitude: 40.42, longitude: -3.70, timezone: 'Europe/Madrid',
    },
  });

  const missing = createWeather({
    fetchImpl: async () => ({ ok: true, json: async () => ({ results: [] }) }),
  });
  assert.deepEqual(await missing.resolvePlace('zzzz-no-city'), { notFound: true });

  const offline = createWeather({
    fetchImpl: async () => { throw new Error('offline'); },
  });
  assert.deepEqual(await offline.resolvePlace('Madrid'), { offline: true });
  assert.deepEqual(await offline.resolvePlace(''), { ok: true, label: '' });
});

test('reminder datetime-local uses cfg.timeZone, not the PC clock', () => {
  const at = Date.parse('2026-11-08T15:00:00.000Z'); // 16:00 Madrid / 09:00 Costa Rica
  assert.equal(formatDateTimeLocal(at, 'Europe/Madrid'), '2026-11-08T16:00');
  assert.equal(formatDateTimeLocal(at, 'America/Costa_Rica'), '2026-11-08T09:00');
  const back = parseDateTimeLocal('2026-11-08T16:00', 'Europe/Madrid');
  assert.equal(formatDateTimeLocal(back, 'Europe/Madrid'), '2026-11-08T16:00');
  assert.equal(formatDateTimeLocal(back, 'America/Costa_Rica'), '2026-11-08T09:00');
});
