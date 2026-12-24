'use strict';

// Her hello when she boots. The sidecar renders each one once with OmniVoice and keeps it in
// voice/models/omnivoice/greet-N.wav, so the next boot says it instantly. `id` is what names
// that file: don't renumber them. English greetings carry their own ids (greet-en-N) so a
// cached Spanish wav can never play in English mode.

const GREETINGS = [
  { id: 'greet-1', text: '¡Hola, humanito! Si sobreviviste sin mí, qué decepción.' },
  { id: 'greet-2', text: 'Bueno, bueno… ya llegué. Que empiece la diversión.' },
  { id: 'greet-3', text: '¡Hola! Seamos mejores amigos hoy también, ¿sí?' },
  { id: 'greet-4', text: 'Ya estoy aquí, tontito. ¿Qué hacemos?' },
];

const GREETINGS_EN = [
  { id: 'greet-en-1', text: 'Hi there, little human! If you survived without me, what a disappointment.' },
  { id: 'greet-en-2', text: 'Well, well… I’m here. Let the fun begin.' },
  { id: 'greet-en-3', text: 'Hi! Let’s be best friends today too, okay?' },
  { id: 'greet-en-4', text: 'I’m here, silly. What are we doing?' },
];

/** A greeting at random, never the one from last boot. */
function pickGreeting({ last = null, random = Math.random, lang } = {}) {
  const pool = lang === 'en' ? GREETINGS_EN : GREETINGS;
  const fresh = pool.filter((item) => item.id !== last);
  const from = fresh.length ? fresh : pool;
  const index = Math.min(from.length - 1, Math.max(0, Math.floor(random() * from.length)));
  return from[index];
}

module.exports = { GREETINGS, GREETINGS_EN, pickGreeting };
