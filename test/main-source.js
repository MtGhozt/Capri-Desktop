'use strict';

// main.js was split into small modules (step 1 of 5): a test that pins the main process source
// reads this bundle instead. Add each new module here when its code moves out of main.js.

const fs = require('node:fs');
const path = require('node:path');

const DIR = path.join(__dirname, '..', 'src', 'main');
// main.js last: slices anchored on its functions still end at the file they expect.
const MODULES = [
  'game-window.js', 'ipc-overlay.js', 'ipc-settings.js', 'ipc-voice.js', 'ipc-misc.js',
  'menu-state.js', 'replies.js', 'turn.js', 'music-wiring.js', 'menu-actions.js', 'apps-wiring.js',
  'screen-capture.js', 'chat-settings.js', 'voice-wiring.js', 'offers.js', 'overlay-window.js',
  'shortcuts.js', 'tray.js', 'state.js', 'lang.js', 'ui-labels.js', 'main.js',
];

module.exports = MODULES
  .map((name) => fs.readFileSync(path.join(DIR, name), 'utf8'))
  .join('\n');
