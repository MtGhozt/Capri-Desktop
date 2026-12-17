'use strict';

// boot() must not touch bubble before `const bubble = new Bubble(...)`: a use in its TDZ
// threw, boot() rejected silently and the overlay never showed while voice kept running.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'js', 'app.js'), 'utf8');
const from = app.indexOf('async function boot()');
const boot = app.slice(from, app.indexOf('boot().catch', from));

test('renderer boot declares bubble before any bubble call', () => {
  const declared = boot.indexOf('const bubble = new Bubble(');
  const firstUse = boot.search(/\bbubble\./);
  assert.ok(declared > 0, 'const bubble = new Bubble(...) exists in boot()');
  assert.ok(firstUse > 0, 'boot() calls bubble');
  assert.ok(declared < firstUse, 'bubble is declared before it is used in boot()');
});

test('renderer boot applies the configured language after bubble init', () => {
  const declared = boot.indexOf('const bubble = new Bubble(');
  const setLang = boot.indexOf('bubble.setLang(config.lang)');
  assert.ok(setLang > declared, 'bubble.setLang(config.lang) runs after bubble init');
  assert.equal((boot.match(/bubble\.setLang\(config\.lang\)/g) || []).length, 1);
});
