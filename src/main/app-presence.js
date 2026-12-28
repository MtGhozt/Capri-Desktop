'use strict';

// Per-app presence rules: show, hide (stow), or sleep Capri when a matching foreground window is
// active (always or only when maximized/fullscreen). Hide and sleep only act on Capri's monitor so
// full-screen/maximized work on a second screen leaves her alone. Never mutates config.visible.

const { gameAppKey, normalizeAppEntry } = require('./game-detect');

const SELF_EXES = new Set(['capri.exe', 'electron.exe']);
const ACTIONS = ['show', 'hide', 'sleep'];
const WHENS = ['any', 'maximized'];

// Basename only: substring matching would treat `code.exe` as a hit for `encode.exe`.
function ruleExeKey(value) {
  const exe = gameAppKey(value);
  if (!exe) return '';
  return exe.endsWith('.exe') ? exe : `${exe}.exe`;
}

function isSelfExe(exePath) {
  return SELF_EXES.has(ruleExeKey(exePath));
}

function normalizeRule(raw) {
  const parsed = normalizeAppEntry(raw);
  if (!parsed) return null;
  const exe = ruleExeKey(parsed.match);
  if (!exe || SELF_EXES.has(exe)) return null;
  const rawAction = String(raw?.action || '').trim().toLowerCase();
  const action = ACTIONS.includes(rawAction) ? rawAction : 'hide';
  const rawWhen = String(raw?.when || '').trim().toLowerCase();
  const when = WHENS.includes(rawWhen) ? rawWhen : 'any';
  const name = String(raw?.name || '').trim() || exe.replace(/\.exe$/i, '');
  return { exe, name, action, when };
}

function cleanAppRules(list) {
  const seen = new Set();
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const rule = normalizeRule(raw);
    if (!rule || seen.has(rule.exe)) continue;
    seen.add(rule.exe);
    out.push(rule);
  }
  return out;
}

function upsertAppRule(rules, raw) {
  const list = cleanAppRules(rules);
  const entry = normalizeRule(raw);
  if (!entry) return list;
  const idx = list.findIndex((r) => r.exe === entry.exe);
  if (idx >= 0) {
    const explicitName = String(raw?.name || '').trim();
    list[idx] = { ...entry, name: explicitName || list[idx].name };
  } else {
    list.push(entry);
  }
  return cleanAppRules(list);
}

function removeAppRule(rules, exe) {
  const key = ruleExeKey(exe);
  if (!key) return cleanAppRules(rules);
  return cleanAppRules(rules).filter((r) => r.exe !== key);
}

function matchesShowRule(windows, rules) {
  const key = ruleExeKey(windows?.fgExe);
  if (!key || SELF_EXES.has(key)) return false;
  const rule = cleanAppRules(rules).find((r) => r.exe === key);
  if (!rule || rule.action !== 'show') return false;
  if (rule.when === 'maximized' && !windows?.fgMax && !windows?.fgFull) return false;
  return true;
}

function evaluatePresence({ windows, rules, sameMonitor = true, gameActive = false } = {}) {
  if (gameActive && !matchesShowRule(windows, rules)) return { kind: 'defer', reason: 'game-mode' };
  const key = ruleExeKey(windows?.fgExe);
  if (!key || SELF_EXES.has(key)) return { kind: 'ignore', reason: 'self' };
  const rule = cleanAppRules(rules).find((r) => r.exe === key);
  if (!rule) return { kind: 'none' };
  if (rule.when === 'maximized' && !windows?.fgMax && !windows?.fgFull) {
    return { kind: 'none', reason: 'not-maximized' };
  }
  if (sameMonitor === false && (rule.action === 'hide' || rule.action === 'sleep')) {
    return { kind: 'none', reason: 'other-monitor' };
  }
  return { kind: 'apply', action: rule.action, rule };
}

function createAppPresence({
  getRules = () => [],
  isUserVisible = () => true,
  isOverlayFolded = () => false,
  isGameActive = () => false,
  sameMonitor = () => true,
  sendCommand = () => {},
  closeChat = () => {},
  onExternalExe = () => {},
} = {}) {
  let hidHer = false;
  let sleptHer = false;
  let wasFoldedBeforeSleep = false;
  let appliedExe = '';
  let appliedAction = '';

  function restore() {
    let woke = false;
    if (hidHer) {
      hidHer = false;
      if (isUserVisible()) sendCommand('stow', { on: false });
    }
    if (sleptHer) {
      sleptHer = false;
      const prevFolded = wasFoldedBeforeSleep;
      wasFoldedBeforeSleep = false;
      if (!prevFolded && isUserVisible()) {
        sendCommand('wake', { silent: true });
        woke = true;
      }
    }
    appliedExe = '';
    appliedAction = '';
    return woke;
  }

  function update(windows) {
    if (windows?.fgExe && !isSelfExe(windows.fgExe)) onExternalExe?.(windows.fgExe);
    const decision = evaluatePresence({
      windows,
      rules: getRules(),
      sameMonitor: sameMonitor(windows),
      gameActive: isGameActive(),
    });
    if (decision.kind === 'defer') {
      if (appliedAction === 'show') {
        appliedExe = '';
        appliedAction = '';
      }
      return;
    }
    if (decision.kind === 'ignore') return;
    if (decision.kind === 'none') {
      restore();
      return;
    }
    const { action, rule } = decision;
    if (action === appliedAction && rule.exe === appliedExe) return;
    if (action === 'show') {
      const wokeByRestore = appliedAction && appliedAction !== 'show' ? restore() : false;
      appliedExe = rule.exe;
      appliedAction = action;
      if (isUserVisible() && isOverlayFolded() && !wokeByRestore) {
        sendCommand('wake', { silent: true });
      }
      return;
    }
    if (appliedAction && appliedAction !== action) restore();
    appliedExe = rule.exe;
    appliedAction = action;
    if (action === 'hide') {
      if (!hidHer && isUserVisible()) {
        closeChat?.();
        hidHer = true;
        sendCommand('stow', { on: true });
      }
    } else if (action === 'sleep') {
      if (!sleptHer && isUserVisible()) {
        wasFoldedBeforeSleep = Boolean(isOverlayFolded());
        sleptHer = true;
        if (!wasFoldedBeforeSleep) sendCommand('sleep');
      }
    }
  }

  function syncRules(windows) {
    if (appliedExe) {
      const stillMatches = cleanAppRules(getRules())
        .some((r) => r.exe === appliedExe && r.action === appliedAction);
      if (!stillMatches) restore();
    }
    update(windows);
  }

  return { update, restore, syncRules };
}

module.exports = {
  SELF_EXES,
  isSelfExe,
  normalizeRule,
  cleanAppRules,
  upsertAppRule,
  removeAppRule,
  matchesShowRule,
  evaluatePresence,
  createAppPresence,
};
