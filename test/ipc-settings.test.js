'use strict';

// config:set live-reload: persist/merge lang+theme, then push to overlay, voice and tray.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

test('config:set lang and theme persist, merge, and broadcast', async (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-ipc-settings-'));
  const handlers = {};
  const ipcMain = {
    handle(name, fn) { handlers[name] = fn; },
    on() {},
  };
  const load = Module._load;
  Module._load = function stub(request, ...rest) {
    if (request === 'electron') {
      return {
        app: { getPath: () => home, getVersion: () => '0.5.0' },
        shell: { openExternal() {}, openPath() {}, showItemInFolder() {} },
      };
    }
    return load.call(this, request, ...rest);
  };
  t.after(() => {
    Module._load = load;
    for (const name of ['../src/main/ipc-settings', '../src/main/config', '../src/main/settings-window']) {
      try { delete require.cache[require.resolve(name)]; } catch { /* gone */ }
    }
    fs.rmSync(home, { recursive: true, force: true });
  });
  for (const name of ['../src/main/ipc-settings', '../src/main/config']) {
    delete require.cache[require.resolve(name)];
  }

  const config = require('../src/main/config');
  config.save({ lang: 'es', wander: true, ui: { theme: 'cyberpunk', logLines: 4 } });

  const sent = [];
  let voiceApplied = 0;
  let trayBuilt = 0;
  const rendererConfig = () => {
    const cfg = config.load();
    return { ...cfg, lang: cfg.lang, langSetting: cfg.lang };
  };
  const updateConfig = (patch) => {
    config.save(patch);
    const cfg = rendererConfig();
    sent.push(['capri:config', cfg]);
    voiceApplied += 1;
    trayBuilt += 1;
    return cfg;
  };

  require('../src/main/ipc-settings').registerSettingsIpc(ipcMain, {
    rendererConfig,
    updateConfig,
    demoWindow() {},
    runHooks() {},
    hooks: { status: () => ({ file: path.join(home, 'hooks.json') }) },
    rebuildTray() {},
    menuState: () => ({}),
    applyMenuAction: async () => ({ ok: true }),
    openSettingsTab() {},
    targetDisplay: () => ({ bounds: { x: 0, y: 0, width: 800, height: 600 } }),
    userSoundsDir: () => home,
    SOUND_EXT: ['.wav'],
    CLAUDE_CODE_HELP: 'https://example.invalid',
    getOverlay: () => null,
    getVoice: () => null,
    getTray: () => null,
    getTrayMenu: () => null,
    getSettingsWindow: () => null,
  });

  const before = await handlers['config:get']();
  assert.equal(before.lang, 'es');
  assert.equal(before.ui.theme, 'cyberpunk');

  const next = await handlers['config:set'](null, { lang: 'en', ui: { theme: 'capri' } });
  assert.equal(next.lang, 'en');
  assert.equal(next.ui.theme, 'capri');
  assert.equal(next.ui.logLines, 4);
  assert.equal(next.wander, true);

  const disk = JSON.parse(fs.readFileSync(path.join(home, 'config.json'), 'utf8'));
  assert.equal(disk.lang, 'en');
  assert.equal(disk.ui.theme, 'capri');
  assert.equal(disk.ui.logLines, 4);
  assert.equal(disk.wander, true);

  assert.equal(sent.length, 1);
  assert.equal(sent[0][0], 'capri:config');
  assert.equal(sent[0][1].lang, 'en');
  assert.equal(sent[0][1].ui.theme, 'capri');
  assert.equal(voiceApplied, 1);
  assert.equal(trayBuilt, 1);
});
