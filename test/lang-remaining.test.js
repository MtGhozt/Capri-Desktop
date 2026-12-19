'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { aboutInfo } = require('../src/main/about');
const { activeVoiceLabel, saveCustomRef } = require('../src/main/voice-ref');
const { UI } = require('../src/main/ui-labels');

const ROOT = path.join(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(ROOT, ...parts), 'utf8');

test('aboutInfo localizes link labels in English and keeps Spanish by default', () => {
  const en = aboutInfo({ version: '0.4.3', lang: 'en' });
  assert.equal(en.dev.find((x) => x.id === 'readme').label, 'Guide');
  assert.equal(en.dev.find((x) => x.id === 'issues').label, 'Report a bug');
  assert.equal(en.other.find((x) => x.id === 'diagnose').label, 'Diagnostics');
  const es = aboutInfo({ version: '0.4.3' });
  assert.equal(es.dev.find((x) => x.id === 'readme').label, 'Guía');
  assert.equal(UI.en.about.guide, 'Guide');
});

test('voice labels localize in English', () => {
  assert.equal(activeVoiceLabel({}, 'en'), 'Default voice');
  assert.equal(activeVoiceLabel({ ttsRef: 'ref/my_ref.wav' }, 'en'), 'Your voice (my_ref.wav)');
  assert.equal(UI.en.voice.savedReady, 'Your voice (file) is ready.');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capri-voice-ref-en-'));
  try {
    const wav = path.join(dir, 'sample.wav');
    fs.writeFileSync(wav, 'RIFF');
    const bad = saveCustomRef({ voiceDir: dir, wavPath: wav, transcript: '  ', lang: 'en' });
    assert.equal(bad.message, 'Type the exact transcript of the audio.');
    const ok = saveCustomRef({ voiceDir: dir, wavPath: wav, transcript: 'Hello there.', lang: 'en' });
    assert.equal(ok.message, 'Your voice (file) is ready.');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('renderer reply and close options are localized', async () => {
  const { pickUi } = await import('../src/renderer/js/ui-labels.js');
  const { replyOptions, closeOptions } = await import('../src/renderer/js/menu/widgets.js');
  assert.deepEqual(replyOptions(pickUi('en')).map((o) => o.label), ['VOICE', 'BLIPS', 'SILENT']);
  assert.deepEqual(closeOptions(pickUi('en')).map((o) => o.label), ['CAREFUL', 'ASK', 'FORCE']);
  assert.deepEqual(replyOptions(pickUi('es')).map((o) => o.label), ['VOZ', 'BLIPS', 'SILENCIO']);
});

test('dev runs never overwrite the installed startup entry', () => {
  const src = read('src', 'main', 'menu-actions.js');
  assert.match(src, /if \(app\.isPackaged\) app\.setLoginItemSettings\(/);
});
