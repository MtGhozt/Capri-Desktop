'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  isSelfExe,
  normalizeRule,
  cleanAppRules,
  upsertAppRule,
  removeAppRule,
  matchesShowRule,
  evaluatePresence,
  createAppPresence,
} = require('../src/main/app-presence');
const { createGameMode } = require('../src/main/game-mode');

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

test('rule exe keys keep .exe, collapse pick-program names, and match the basename exactly', () => {
  assert.equal(normalizeRule({ exe: 'capri', action: 'hide' }), null);
  assert.deepEqual(
    normalizeRule({ exe: 'Code', name: 'VS Code', action: 'hide', when: 'maximized' }),
    { exe: 'code.exe', name: 'VS Code', action: 'hide', when: 'maximized' },
  );

  const picked = upsertAppRule([], { exe: 'Code', name: 'VS Code', action: 'hide', when: 'maximized' });
  const merged = upsertAppRule(picked, { exe: 'code.exe', action: 'sleep', when: 'any' });
  assert.deepEqual(merged, [{ exe: 'code.exe', name: 'VS Code', action: 'sleep', when: 'any' }]);
  assert.deepEqual(removeAppRule(merged, 'Code'), []);

  const rules = [{ exe: 'code.exe', name: 'VS Code', action: 'hide', when: 'any' }];
  assert.equal(
    evaluatePresence({ windows: { fgExe: 'C:\\Tools\\Code.exe' }, rules }).action,
    'hide',
  );
  assert.deepEqual(
    evaluatePresence({ windows: { fgExe: 'C:\\Tools\\encode.exe' }, rules }),
    { kind: 'none' },
  );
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

test('show respects manual stow, restores hide/sleep without double wake, and syncRules restores hide', () => {
  const cmds = [];
  let rules = [
    { exe: 'discord.exe', action: 'show', when: 'any' },
    { exe: 'code.exe', action: 'hide', when: 'any' },
    { exe: 'obs64.exe', action: 'sleep', when: 'any' },
  ];
  let visible = false;
  let folded = true;
  const presence = createAppPresence({
    getRules: () => rules,
    isUserVisible: () => visible,
    isOverlayFolded: () => folded,
    sendCommand: (name, payload) => cmds.push(payload ? [name, payload] : [name]),
  });

  // (a) Manual stow (isUserVisible() === false) is respected by show.
  presence.update({ fgExe: 'C:\\Discord.exe' });
  assert.deepEqual(cmds, []);
  assert.equal(visible, false);

  // (b) Switching from automatic sleep or hide to show restores cleanly without double-waking.
  visible = true;
  folded = false;
  presence.update({ fgExe: 'C:\\obs64.exe' });
  folded = true;
  presence.update({ fgExe: 'C:\\Discord.exe' });
  assert.deepEqual(cmds, [['sleep'], ['wake', { silent: true }]]);

  cmds.length = 0;
  folded = false;
  presence.update({ fgExe: 'C:\\Code.exe' });
  presence.update({ fgExe: 'C:\\Discord.exe' });
  assert.deepEqual(cmds, [['stow', { on: true }], ['stow', { on: false }]]);

  // (c) Deleting an active hide rule while Settings/self is in front restores immediately.
  cmds.length = 0;
  presence.update({ fgExe: 'C:\\Code.exe' });
  rules = [{ exe: 'discord.exe', action: 'show', when: 'any' }];
  presence.syncRules({ fgExe: 'C:\\Apps\\Capri.exe' });
  assert.deepEqual(cmds, [['stow', { on: true }], ['stow', { on: false }]]);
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

test('explicit show rule overrides gameMode for fullscreen non-game apps like ankar.exe', () => {
  const cmds = [];
  let rules = [{ exe: 'ankar.exe', action: 'show', when: 'any' }];
  let folded = false;
  const gameMode = createGameMode({
    enabled: () => true,
    apps: () => [],
    showOverride: (w) => matchesShowRule(w, rules),
    onEnter: () => { folded = true; },
    onExit: () => { folded = false; },
  });
  const presence = createAppPresence({
    getRules: () => rules,
    isUserVisible: () => true,
    isOverlayFolded: () => folded,
    isGameActive: () => gameMode.active(),
    sendCommand: (name, payload) => cmds.push(payload ? [name, payload] : [name]),
  });

  const tick = (win) => {
    gameMode.update(win);
    presence.update(win);
  };

  // Fullscreen ankar.exe with when:'any' stays out of game mode and never sleeps.
  tick({ fgExe: 'C:\\Apps\\ankar.exe', fgFull: true });
  assert.equal(gameMode.active(), false);
  assert.deepEqual(cmds, []);

  // Real fullscreen game enters game mode and folds Capri.
  tick({ fgExe: 'D:\\Games\\Hades.exe', fgFull: true });
  assert.equal(gameMode.active(), true);
  assert.equal(folded, true);

  // Switching to ankar.exe exits game mode immediately and wakes cleanly even if still folded.
  gameMode.update({ fgExe: 'C:\\Apps\\ankar.exe', fgFull: true });
  assert.equal(gameMode.active(), false);
  folded = true;
  presence.update({ fgExe: 'C:\\Apps\\ankar.exe', fgFull: true });
  assert.deepEqual(cmds, [['wake', { silent: true }]]);
  folded = false;

  // Returning to Hades.exe clears the show rule and re-enters game mode normally.
  tick({ fgExe: 'D:\\Games\\Hades.exe', fgFull: true });
  assert.equal(gameMode.active(), true);
  assert.equal(folded, true);

  // when:'maximized' with fgFull:true also overrides game mode.
  rules = [{ exe: 'ankar.exe', action: 'show', when: 'maximized' }];
  tick({ fgExe: 'C:\\Apps\\ankar.exe', fgFull: true });
  assert.equal(gameMode.active(), false);
  assert.equal(folded, false);
  assert.deepEqual(cmds, [['wake', { silent: true }]]);
});
