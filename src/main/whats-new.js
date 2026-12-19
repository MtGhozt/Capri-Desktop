'use strict';

// One short bubble the first time she boots after an update, plus "¿qué hay de nuevo?" on demand.
// Add the lines for each release here; a version with no entry says nothing.

const { normalizeCommandText } = require('./command-text');

const NOTES = {
  '0.5.0': {
    es: [
      'El instalador de Windows es un asistente bilingüe (español e inglés), con carpeta elegible y acceso directo al escritorio.',
      'Elegí español o inglés en Ajustes › Comportamiento: menús, burbuja, chat al lado y avisos van en tu idioma.',
      'Las líneas que dice Capri por voz siguen en carácter en ambos idiomas; el clima, fechas y Whisper usan el mismo idioma.',
      '«¿Qué hay de nuevo?» y la burbuja de actualización leen las notas en tu idioma (versiones viejas siguen en español).',
    ],
    en: [
      'The Windows installer is an assisted bilingual wizard (Spanish and English), with a choosable folder and desktop shortcut.',
      'Pick Spanish or English in Settings › Behavior: menus, bubble, side chat, and notices follow your language.',
      'Capri’s spoken command lines stay in character in both languages; weather, dates, and Whisper use the same language.',
      '“What’s new?” and the update bubble read release notes in your language (older versions stay Spanish-only).',
    ],
  },
  '0.4.3': [
    'Si te falta espacio para la voz clonada, ahora te digo cuánto necesitás en vez de un error genérico.',
    'Arreglé la voz clonada en PCs donde se caía a la voz normal al cargar.',
    'Si ya tenías el modelo de voz bajado, lo reuso en vez de descargarlo otra vez.',
    'El micrófono abre bien en más dispositivos, y si falla pruebo el predeterminado.',
  ],
  '0.4.2': [
    'Abrí el chat al lado desde el menú, la bandeja o «abrí el chat»: me sentás en el borde y charlamos ahí.',
    'Los bloques de código tienen Copiar; uso el mismo cerebro que la burbuja, no otro pipeline.',
    'Si hablás desde el chat, te respondo corto por voz; la respuesta completa queda en la ventana.',
    'Arrastrame entre monitores: el overlay me sigue al cruzar pantallas.',
    'Si OmniVoice se rompe por null bytes, lo registro, reparo el cache cuando toca y Reinstalar voz hace un arreglo de verdad.',
  ],
  '0.4.1': [
    'Si el antivirus frena la descarga de voz, uso los certificados de Windows y te muestro error + Reintentar (no me cuelgo en «descargando»).',
    'OmniVoice en Windows ya no necesita triton.',
    'Menos RAM en reposo: torch solo si OmniVoice corre de verdad; Kokoro y Whisper cargan más inteligentes.',
  ],
  '0.4.0': [
    'Actualizo con un clic: bajo el instalador, verifico su SHA-256 y listo.',
    'Sin modelo: «mi PC anda lenta», internet, ventana perdida, brillo y liberar espacio (te pregunto antes).',
    'Siento tu PC: te aviso si conectás auriculares o cargador, o si la CPU o la batería andan mal.',
    'Habilidades con interruptor en Ajustes: apagá lo que no uses y el modelo lee menos.',
    'Duermo oído y modelo local si no los usás. En Ajustes: «Probar micrófono» y Ctrl+F para buscar.',
  ],
  '0.3.1': [
    'Recordatorios con fecha y hora: «agregalo a mi calendario» o el botón en Ajustes abren Google Calendar ya completado.',
    'Sin login ni API: se abre la página del evento en tu navegador; mis burbujas y avisos de voz siguen igual.',
    '«¿Qué sabés hacer?» te resume lo que puedo hacer, sin gastar modelo.',
    'Búsquedas rápidas: «buscame X en Google» o «en Spotify» abre la búsqueda, sin leer resultados.',
    'Si cerrás Ajustes un rato, suelto su memoria; al abrirlo otra vez arranca limpio.',
  ],
  '0.3.0': [
    'Perfil automático según tu PC (GPU/VRAM): te lo ofrezco al arrancar y en Ajustes.',
    'Voz más rápida: la primera frase sale sin espera; si falta VRAM, paso a Kokoro sin trabar tu PC.',
    'En juegos: «No molestar» o «Comentar de vez en cuando» (encima sin capturar clics).',
    'Zoom/Teams/Slack/Discord/Spotify ya no cuentan como juego; Alt+Tab te desbloquea al toque.',
    'YouTube Music en Ajustes › Música, y Spotify confirma que la canción arrancó.',
    '«Mirá mi pantalla» ya no abre el recorte, y filtro frases fantasma del mic («¡Suscríbete!»).',
  ],
  '0.2.12': [
    'Discord, Spotify y otras apps normales ya no cuentan como juego.',
    'No molestar siempre obedece si lo apagás o prendés a mano.',
    'Ajustes › Oído abre sin trabarse.',
    '«Poné música» / «poné una canción» sin título reanuda, no busca esas palabras.',
  ],
  '0.2.11': [
    'En juegos (también Minecraft) ya no aparezco ni bloqueo el mouse.',
    'El campo de ciudad en Ajustes ya no muestra un ejemplo con una ubicación real.',
    'Podés crear el acceso directo del escritorio desde Ajustes con un interruptor.',
    'Arreglos internos: modelo local más estable y la confirmación de Salir.',
  ],
  '0.2.10': [
    'Sin la casilla de OmniVoice hablo directo con la voz normal: sin «Cargando voz…» ni aviso de Torch.',
    'Si abrís Capri dos veces o hay un proceso de voz colgado, espero y sigo con tu voz clonada, no con la normal.',
    'Reinstalar la voz desde Ajustes ya arregla la clonada, y el aviso dice qué hacer (marcar OmniVoice, requiere NVIDIA).',
    'Mi risa suena a «ja, ja, ja», no a una "a" larga.',
  ],
  '0.2.9': [
    'Capri hace cosas en tu PC: volumen, ajustes de Windows, tema claro/oscuro, batería, disco, RAM e IP.',
    '«Recortá la pantalla» abre el recorte de Windows.',
    'Ordená ventanas: «poné Discord a la izquierda y Chrome a la derecha», maximizar, minimizar o restaurar.',
    'Buscá archivos en tus carpetas y Capri te los muestra en el Explorador.',
    '«Callate» corta la voz al instante, y los comandos chocan menos entre sí.',
    'La versión se ve en el chat y en Ajustes, para reportar errores más fácil.',
  ],
  '0.2.8': [
    'Clima/feriados en carácter; si el modelo falla, te contesto igual sin cartel de error.',
    'Recordatorios con aviso previo, editor en Ajustes y formato 12h/24h en Comportamiento.',
    'Clip: ShadowPlay en NVIDIA, o Win+Alt+G (Xbox Game Bar) si no hay NVIDIA.',
    'Menú más fluido y voz más estable; al mirar la pantalla uso el monitor de adelante.',
  ],
  '0.2.7': [
    'Volví a Gemini gratis y, si preguntás qué modelo soy, te digo el mío real; tu modelo elegido a mano no se toca.',
    'Los recordatorios ya se decían en voz alta desde la 0.2.6; ahora, si la voz falla, la burbuja igual aparece.',
    'Vuelvo a usar tu GPU compatible para clonar voz; armar la tuya son 2 pasos: .wav, escribir qué dice y guardar.',
  ],
  '0.2.6': [
    'Ahora uso la hora de tu país, y la podés elegir en Ajustes.',
    'Podés pedirme timers y recordatorios por voz, y te esperan aunque cierres Capri.',
    'La primera vez que bajo mi voz te lo digo claro, y el texto aparece aunque la voz tarde.',
  ],
  '0.2.5': [
    'Ahora entiendo varios comandos en una frase, y Spotify entiende más frases y reintenta si falla.',
    'Si la GPU no alcanza para clonar voz te aviso, y tu voz personalizada queda en 2 pasos.',
    'Claude Code se detecta aunque no esté en el PATH, y mis respuestas tienen más contexto.',
  ],
  '0.2.4': [
    'Groq y Mistral volvieron, y los atajos se editan desde mi menú.',
    'Namida te dice qué suena, Mis apps abre carpetas y ya sé cómo llamarte.',
    'Diagnóstico + Abrir log para reportar, y las caricias ahora ronronean (3 seguidas me fastidian).',
  ],
};

const WHATS_NEW_RE = /^(?:que\s+hay\s+de\s+nuevo|novedades|que\s+cambio|que\s+trae\s+(?:esta\s+|la\s+)?(?:version|actualizacion)|what(?:\s+s|\s+is)?\s+new|what\s+changed)\b/;

/** The lines for `version`, or null when this version has nothing to say. */
function notesFor(version, notes = NOTES, lang = 'es') {
  const key = String(version || '').replace(/^v/i, '').trim();
  const entry = notes[key];
  if (!entry) return null;
  if (Array.isArray(entry)) return entry;
  const L = lang === 'en' ? 'en' : 'es';
  return entry[L] || entry.es || null;
}

/** What to show at boot: nothing on a fresh install, on the same version, or with no notes. */
function bootNotes({ version, lastSeenVersion, configExisted = false, notes = NOTES, lang = 'es' } = {}) {
  const seen = String(lastSeenVersion || '').trim();
  const now = String(version || '').trim();
  if (!now) return null;
  // No lastSeenVersion can also mean an upgrade from before that field existed: an existing
  // config.json proves it, so the notes are shown this one time.
  if (!seen) return configExisted ? notesFor(now, notes, lang) : null;
  if (seen === now) return null;
  return notesFor(now, notes, lang);
}

const isWhatsNewCommand = (text) => WHATS_NEW_RE.test(normalizeCommandText(text));

module.exports = { NOTES, notesFor, bootNotes, isWhatsNewCommand };
