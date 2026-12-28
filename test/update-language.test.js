'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const os = require('node:os');
const config = require('../src/main/config');
const upd = require('../src/main/update-install');

const GH = 'https://github.com/MtGhozt/Capri-Desktop/releases/download/v0.4.0/';
const NAME = 'Capri-Setup-0.4.0.exe';

test('installUpdate resolves auto-language messages from the system language', async () => {
  const originalLoad = config.load;
  const originalModuleLoad = Module._load;
  const electronApp = { getPreferredSystemLanguages: () => [] };
  config.load = () => ({ lang: 'auto' });
  Module._load = function (request, parent, isMain) {
    return request === 'electron'
      ? { app: electronApp }
      : originalModuleLoad.call(this, request, parent, isMain);
  };
  try {
    upd.setAvailable({ version: '0.4.0', url: GH, installerUrl: GH + NAME, sumsUrl: GH + 'SHA256SUMS.txt', filename: NAME });
    for (const [systemLanguage, prefix] of [['en-US', 'Could not update:'], ['es-ES', 'No pude actualizar:']]) {
      electronApp.getPreferredSystemLanguages = () => [systemLanguage];
      const result = await upd.installUpdate({
        app: { getPath: () => os.tmpdir() },
        download: async () => { throw new Error('boom'); },
      });
      assert.equal(result.ok, false);
      assert.ok(result.message.startsWith(prefix), result.message);
    }
  } finally {
    config.load = originalLoad;
    Module._load = originalModuleLoad;
  }
});
