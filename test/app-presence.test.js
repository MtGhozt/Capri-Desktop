'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  isSelfExe,
  normalizeRule,
  cleanAppRules,
  upsertAppRule,
  removeAppRule,
  evaluatePresence,
  createAppPresence,
} = require('../src/main/app-presence');

test('isSelfExe recognizes Capri and Electron executables', () => {
  assert.equal(isSelfExe('C:\\Apps\\Capri.exe'), true);
  assert.equal(isSelfExe('C:\\dev\\node_modules\\electron\\dist\\electron.exe'), true);
  assert.equal(isSelfExe('C:\\Apps\\Code.exe'), false);
  assert.equal(isSelfExe(''), false);
});

test('normalizeRule, cleanAppRules, upsertAppRule, and removeAppRule manage rules', () => {
  assert.equal(normalizeRule(null), null);
  assert.equal(normalizeRule({ exe: 'capri.exe', action: 'hide' }), null);
  assert.equal(normalizeRule({ exe: 'C:\\dev\\electron.exe', action: 'sleep' }), null);
  assert.deepEqual(
    normalizeRule({ exe: 'C:\\Tools\\Code.exe', action: 'bogus', when: 'weird' }),
    { exe: 'code.exe', name: 'code', action: 'hide', when: 'any' },
  );
  assert.deepEqual(
    normalizeRule({ exe: 'Code.exe', name: 'VS Code', action: 'sleep', when: 'maximized' }),
    { exe: 'code.exe', name: 'VS Code', action: 'sleep', when: 'maximized' },
  );

  const deduped = cleanAppRules([
    { exe: 'Code.exe', name: 'VS Code', action: 'hide', when: 'any' },
    { exe: 'C:\\Tools\\code.exe', name: 'Dup', action: 'sleep', when: 'maximized' },
    { exe: 'capri.exe', action: 'hide' },
  ]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].name, 'VS Code');

  const updated = upsertAppRule(deduped, { exe: 'code.exe', action: 'sleep', when: 'maximized' });
  assert.deepEqual(updated, [{ exe: 'code.exe', name: 'VS Code', action: 'sleep', when: 'maximized' }]);

  const added = upsertAppRule(updated, { exe: 'Discord.exe', action: 'show', when: 'any' });
  assert.equal(added.length, 2);

  assert.deepEqual(removeAppRule(added, 'C:\\Apps\\Code.exe'), [
    { exe: 'discord.exe', name: 'discord', action: 'show', when: 'any' },
  ]);
});

test('evaluatePresence respects when, per-monitor, self exe, and game mode', () => {
  const rules = [
    { exe: 'code.exe', name: 'Code', action: 'hide', when: 'maximized' },
    { exe: 'discord.exe', name: 'Discord', action: 'show', when: 'any' },
    { exe: 'obs64.exe', name: 'OBS', action: 'sleep', when: 'any' },
  ];

  assert.deepEqual(
    evaluatePresence({ windows: { fgExe: 'C:\\Code.exe', fgMax: true }, rules, gameActive: true }),
    { kind: 'defer', reason: 'game-mode' },
  );
  assert.deepEqual(
    evaluatePresence({ windows: { fgExe: 'C:\\Capri.exe' }, rules }),
    { kind: 'ignore', reason: 'self' },
  );
  assert.deepEqual(
    evaluatePresence({ windows: { fgExe: 'C:\\Code.exe', fgMax: false, fgFull: false }, rules }),
    { kind: 'none', reason: 'not-maximized' },
  );
  assert.equal(
    evaluatePresence({ windows: { fgExe: 'C:\\Code.exe', fgMax: true }, rules }).action,
    'hide',
  );
  assert.equal(
    evaluatePresence({ windows: { fgExe: 'C:\\Code.exe', fgFull: true }, rules }).action,
    'hide',
  );
  assert.deepEqual(
    evaluatePresence({ windows: { fgExe: 'C:\\Code.exe', fgMax: true }, rules, sameMonitor: false }),
    { kind: 'none', reason: 'other-monitor' },
  );
  assert.deepEqual(
    evaluatePresence({ windows: { fgExe: 'C:\\obs64.exe' }, rules, sameMonitor: false }),
    { kind: 'none', reason: 'other-monitor' },
  );
  assert.equal(
    evaluatePresence({ windows: { fgExe: 'C:\\Discord.exe' }, rules, sameMonitor: false }).action,
    'show',
  );
  assert.deepEqual(
    evaluatePresence({ windows: { fgExe: 'C:\\Notepad.exe' }, rules }),
    { kind: 'none' },
  );
});

test('hide sends stow without changing user visibility and restores on leave or other monitor', () => {
  const cmds = [];
  let closed = 0;
  let visible = true;
  let same = true;
  let external = '';
  const presence = createAppPresence({
    getRules: () => [{ exe: 'code.exe', name: 'Code', action: 'hide', when: 'any' }],
    isUserVisible: () => visible,
    sameMonitor: () => same,
    sendCommand: (name, payload) => cmds.push([name, payload]),
    closeChat: () => { closed += 1; },
    onExternalExe: (exe) => { external = exe; },
  });

  presence.update({ fgExe: 'C:\\Tools\\Code.exe' });
  presence.update({ fgExe: 'C:\\Tools\\Code.exe' }); // idempotent
  assert.equal(external, 'C:\\Tools\\Code.exe');
  assert.equal(closed, 1);
  assert.equal(visible, true);
  assert.deepEqual(cmds, [['stow', { on: true }]]);

  // Self window does not restore or overwrite lastExternalExe.
  presence.update({ fgExe: 'C:\\Apps\\Capri.exe' });
  assert.equal(external, 'C:\\Tools\\Code.exe');
  assert.deepEqual(cmds, [['stow', { on: true }]]);

  // Moving to another monitor restores Capri.
  same = false;
  presence.update({ fgExe: 'C:\\Tools\\Code.exe' });
  assert.deepEqual(cmds, [['stow', { on: true }], ['stow', { on: false }]]);

  // Manually hidden user: hide rule must not send stow or later unhide her.
  cmds.length = 0;
  same = true;
  visible = false;
  presence.update({ fgExe: 'C:\\Tools\\Code.exe' });
  presence.update({ fgExe: 'C:\\Windows\\notepad.exe' });
  assert.deepEqual(cmds, []);
});

test('sleep uses sleep/wake and does not wake when already folded', () => {
  const cmds = [];
  let folded = false;
  const presence = createAppPresence({
    getRules: () => [
      { exe: 'obs64.exe', action: 'sleep', when: 'any' },
      { exe: 'vlc.exe', action: 'sleep', when: 'any' },
    ],
    isUserVisible: () => true,
    isOverlayFolded: () => folded,
    sendCommand: (name, payload) => cmds.push(payload ? [name, payload] : [name]),
  });

  presence.update({ fgExe: 'C:\\obs64.exe' });
  assert.deepEqual(cmds, [['sleep']]);
  folded = true;
  // Switching to another sleep rule must not lose that we put her to sleep.
  presence.update({ fgExe: 'C:\\vlc.exe' });
  assert.deepEqual(cmds, [['sleep']]);
  presence.update({ fgExe: 'C:\\explorer.exe' });
  assert.deepEqual(cmds, [['sleep'], ['wake', { silent: true }]]);

  // Already folded before matching: do not sleep or wake.
  cmds.length = 0;
  folded = true;
  presence.update({ fgExe: 'C:\\obs64.exe' });
  presence.update({ fgExe: 'C:\\explorer.exe' });
  assert.deepEqual(cmds, []);
});

test('show temporarily unhides and wakes, then syncRules restores on delete', () => {
  const cmds = [];
  let rules = [{ exe: 'discord.exe', action: 'show', when: 'any' }];
  let visible = false;
  let folded = true;
  const presence = createAppPresence({
    getRules: () => rules,
    isUserVisible: () => visible,
    isOverlayFolded: () => folded,
    sendCommand: (name, payload) => cmds.push([name, payload]),
  });

  presence.update({ fgExe: 'C:\\Discord.exe' });
  assert.deepEqual(cmds, [['stow', { on: false }], ['wake', { silent: true }]]);
  assert.equal(visible, false);

  // Deleting the active rule while Settings/self is in front restores immediately.
  rules = [];
  presence.syncRules({ fgExe: 'C:\\Apps\\Capri.exe' });
  assert.deepEqual(cmds, [['stow', { on: false }], ['wake', { silent: true }], ['stow', { on: true }]]);
});

test('game mode defers without restoring an already-applied rule', () => {
  const cmds = [];
  let gameActive = false;
  const presence = createAppPresence({
    getRules: () => [{ exe: 'code.exe', action: 'hide', when: 'any' }],
    isGameActive: () => gameActive,
    sendCommand: (name, payload) => cmds.push([name, payload]),
  });

  presence.update({ fgExe: 'C:\\Code.exe' });
  gameActive = true;
  presence.update({ fgExe: 'D:\\Games\\Game.exe', fgFull: true });
  assert.deepEqual(cmds, [['stow', { on: true }]]);
});
