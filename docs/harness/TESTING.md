# TESTING

## Run
`pnpm test` runs `node --test test/*.test.js --test-force-exit` (built-in `node:test`, no framework). One file: `node --test test/foo.test.js`. Voice (Python) logic lives in `voice/test_*.py` and is gated once by `test/voice-python.test.js` (`unittest discover`); remaining `test/voice-*.test.js` files that call `voice-py.js` are JS↔Python integration.

`pnpm test:e2e` is a Playwright smoke test; slow, needs a real Electron window, not part of the gate.

## Guard tests (do not weaken)
- `test/module-graph.test.js` — syntax, relative import/require resolution, ESM named import ↔ export matching.
- `test/size-limits.test.js` — every source file ≤ 600 lines; listed offenders (`main.js`, `capri.js`, ...) may only shrink. Lower the number after splitting, never raise it.
- `test/intent-collisions.test.js` — chat phrases must route to one intent (`classify`, `detectInfoKinds`, weather). Add a case when you add a command phrase.
- `test/packaged-requires.test.js` — files required at runtime are shipped in the build.

## Writing a unit test
1. Put the logic in a pure function (input → output, no `electron`, no DOM, no network, injectable clock/fs).
2. `require` it from `test/<name>.test.js`:
```js
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { fn } = require('../src/main/<module>');
test('does X', () => assert.equal(fn('in'), 'out'));
```
3. Main/renderer helpers: same pattern; for source-shape checks see `main-source.js` / `menu-source.js`. Voice helpers: `voice/test_*.py` (pure sidecar) or a `test/voice-*.test.js` that crosses JS and Python via `voice-py.js`.
4. Bug fix: the test must fail before the fix.

## Dev debug capture (`--dev`)
With the app running under `--dev` (`pnpm dev`), trigger a screenshot of the overlay window via:
- `POST http://127.0.0.1:47823/debug/capture` with JSON body `{"name":"..."}`.
- Saves a PNG to `captures/<name>.png` in the repo root (or `userData/captures` when packaged).
- Captures the overlay window only.

## Not testable headlessly (report "not verified by eye/ear")
- Electron windows: overlay, click-through, focus, multi-monitor, tray.
- Real audio: wake word, STT, TTS quality, volume/media keys.
- GPU/VRAM behavior, OmniVoice load times.
- Windows Explorer/startup entry, installer (NSIS), auto-update.
- Real LLM/Gemini calls.