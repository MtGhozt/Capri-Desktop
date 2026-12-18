'use strict';

// Custom clone ref for Ajustes › AUDIO: a short .wav + exact transcript → voice/ref/my_ref.*.
// ttsRef null means OmniVoice voice-design (ttsDesign), not “TTS off”.

const fs = require('node:fs');
const path = require('node:path');
const { uiLabels, uiFill } = require('./ui-labels');

const DEFAULT_TTS_DESIGN = 'voz femenina joven, juguetona, español latino, clara';
const CUSTOM_REF_REL = path.join('ref', 'my_ref.wav');

function activeVoiceLabel(voice, lang = 'es') {
  const v = uiLabels(lang).voice;
  const ref = String(voice?.ttsRef || '').trim();
  return ref
    ? uiFill(v.yourVoice, { file: String(voice?.ttsSourceName || path.basename(ref)) })
    : v.defaultVoice;
}

function usesCloneRef(voice) {
  return Boolean(String(voice?.ttsRef || '').trim());
}

// Same-name .txt beside the chosen .wav, ready to prefill the transcript field.
function transcriptFor(wavPath, transcriptPath = '') {
  const file = String(transcriptPath || '').trim()
    || String(wavPath || '').trim().replace(/\.wav$/i, '.txt');
  try {
    return fs.readFileSync(file, 'utf8').trim();
  } catch {
    return '';
  }
}

function saveCustomRef({
  voiceDir,
  wavPath,
  transcript,
  transcriptPath,
  lang = 'es',
  copyFileSync = fs.copyFileSync,
  writeFileSync = fs.writeFileSync,
  mkdirSync = fs.mkdirSync,
  existsSync = fs.existsSync,
} = {}) {
  const v = uiLabels(lang).voice;
  const wav = String(wavPath || '').trim();
  const sidecar = wav.replace(/\.wav$/i, '.txt');
  const textFile = transcriptPath || (existsSync(sidecar) ? sidecar : '');
  const text = String(transcript || (textFile && fs.readFileSync(textFile, 'utf8')) || '').trim();
  if (!text) return { ok: false, message: v.needTranscript };
  const dir = path.resolve(String(voiceDir || '').trim());
  if (!dir || !existsSync(dir)) {
    return { ok: false, message: v.needFolder };
  }
  const src = path.resolve(wav);
  if (!src || !existsSync(src) || !/\.wav$/i.test(src)) {
    return { ok: false, message: v.needWav };
  }
  const refDir = path.join(dir, 'ref');
  mkdirSync(refDir, { recursive: true });
  const destWav = path.join(dir, CUSTOM_REF_REL);
  const destTxt = destWav.replace(/\.wav$/i, '.txt');
  copyFileSync(src, destWav);
  writeFileSync(destTxt, `${text}\n`, 'utf8');
  return {
    ok: true,
    ttsRef: CUSTOM_REF_REL.replace(/\\/g, '/'),
    sourceName: path.basename(src),
    message: v.savedReady,
  };
}

module.exports = {
  DEFAULT_TTS_DESIGN,
  CUSTOM_REF_REL,
  activeVoiceLabel,
  usesCloneRef,
  transcriptFor,
  saveCustomRef,
};
