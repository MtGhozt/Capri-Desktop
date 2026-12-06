// Which Claude/Cursor hook events may move Capri on screen. Tool bursts are throttled so a
// busy agent cannot spam attend/pulse (and accidentally steal focus) on every Pre/PostToolUse.

export const TOOL_BURST = new Set(['PreToolUse', 'PostToolUse']);
export const REACT_COOLDOWN_MS = 10_000;

/** @returns {{ react: boolean, state: object }} */
export function shouldVisuallyReact(evt, state = {}, now = Date.now()) {
  const name = evt?.hook_event_name;
  const origin = typeof evt?.origin === 'string' && evt.origin ? evt.origin : 'unknown';
  if (!TOOL_BURST.has(name)) return { react: true, state };
  const last = state.lastReact?.[origin] || 0;
  if (now - last < REACT_COOLDOWN_MS) return { react: false, state };
  return {
    react: true,
    state: { ...state, lastReact: { ...state.lastReact, [origin]: now } },
  };
}
