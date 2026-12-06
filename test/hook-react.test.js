'use strict';

// Hook visual reactions: tool bursts throttle; meaningful events always react; never Electron focus.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });

test('tool bursts allow one visual reaction per origin per 10s', async () => {
  const { shouldVisuallyReact, REACT_COOLDOWN_MS } = await import('../src/renderer/js/hook-react.js');
  let state = {};
  const t0 = 1_000_000;
  const first = shouldVisuallyReact({ hook_event_name: 'PreToolUse', origin: 'cursor' }, state, t0);
  assert.equal(first.react, true);
  state = first.state;
  const burst = shouldVisuallyReact({ hook_event_name: 'PostToolUse', origin: 'cursor' }, state, t0 + 500);
  assert.equal(burst.react, false);
  const other = shouldVisuallyReact({ hook_event_name: 'PreToolUse', origin: 'claude' }, state, t0 + 500);
  assert.equal(other.react, true);
  const later = shouldVisuallyReact(
    { hook_event_name: 'PreToolUse', origin: 'cursor' },
    state,
    t0 + REACT_COOLDOWN_MS,
  );
  assert.equal(later.react, true);
});

test('Stop / error / Notification always visually react', async () => {
  const { shouldVisuallyReact } = await import('../src/renderer/js/hook-react.js');
  for (const name of ['Stop', 'StopFailure', 'PostToolUseFailure', 'Notification', 'UserPromptSubmit']) {
    const out = shouldVisuallyReact({ hook_event_name: name, origin: 'cursor' }, {}, 1);
    assert.equal(out.react, true, name);
  }
});

test('throttled PreToolUse skips attend/pulse but still counts the tool', async () => {
  const { Brain } = await import('../src/renderer/js/brain.js');
  const attend = [];
  const pulse = [];
  const panel = {
    current: null,
    say() {},
    hide() {},
    setTicker() {},
    clearKind() {},
    updateLog() {},
  };
  const capri = {
    mode: 'work',
    windows: { fg: null, wins: [] },
    wake() {},
    attend: () => attend.push(1),
    setMode() {},
    pulse: () => pulse.push(1),
    spark() {},
    goToWork() {},
  };
  const brain = new Brain({
    capri, panel, voice: { play() {} }, host: {}, lang: 'es',
  });
  const at = { origin: 'cursor', session_id: 's1', cwd: 'C:\\x' };
  brain.handle({ ...at, hook_event_name: 'PreToolUse', tool_name: 'Read', tool_input: { file_path: 'a.js' } });
  brain.handle({ ...at, hook_event_name: 'PreToolUse', tool_name: 'Read', tool_input: { file_path: 'b.js' } });
  brain.handle({ ...at, hook_event_name: 'PostToolUse' });
  assert.equal(attend.length, 1);
  assert.equal(pulse.length, 1);
  assert.equal(brain.session(at).count, 2);
});

test('bridge hook path never calls show() or focus()', () => {
  const bridge = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'bridge.js'), 'utf8');
  assert.doesNotMatch(bridge, /\.show\s*\(/);
  assert.doesNotMatch(bridge, /\.focus\s*\(/);
  assert.doesNotMatch(bridge, /moveTop|setAlwaysOnTop|setFocusable/);
  const main = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'main.js'), 'utf8');
  const from = main.indexOf('createBridge({');
  const block = main.slice(from, main.indexOf('});', from) + 3);
  assert.match(block, /claude:event/);
  assert.doesNotMatch(block, /\.show\s*\(|\.focus\s*\(|moveTop|setAlwaysOnTop/);
});
