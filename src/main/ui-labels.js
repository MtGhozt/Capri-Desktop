'use strict';

// User-facing copy outside tray labels (labels.js) and command lines (lines-es/en).
// Same pattern: per-lang object, no i18n framework.

const UI = {
  es: {
    vcMessage: 'Falta Microsoft Visual C++ Redistributable (x64). Instalalo, reiniciá la PC y abrí Capri de nuevo.',
    voiceInstalled: 'Voz instalada',
    micTest: {
      'no-voice': 'La voz no está activa: abrí Ajustes › Oído y voz y revisá que haya voz instalada.',
      'mic-off': 'El micrófono está apagado: activalo y probá de nuevo.',
      busy: 'Estoy escuchando otra cosa: probá en un momento.',
      'no-audio': 'No llegó audio del micrófono: revisá el dispositivo de entrada.',
      timeout: 'Whisper tardó demasiado en cargar: probá de nuevo en un rato.',
      fail: 'No pude probar el micrófono: {detail}.',
      heard: 'Whisper oyó: «{heard}»',
      quiet: 'No oí nada: el micrófono casi no capta sonido (revisá el dispositivo de entrada).',
      noWords: 'Captó sonido pero ninguna palabra: hablá más cerca y probá de nuevo.',
    },
    voiceStatus: {
      voiceOff: 'Voz apagada: elegí VOZ de nuevo o una carpeta de voz.',
      sidecarDown: 'El sidecar de voz no arrancó.',
      downloading: 'Descargando voz…',
      loading: 'Cargando voz…',
      ttsFailed: 'TTS no arrancó: revisá voice.log.',
      kokoroFallback: 'Sin OmniVoice: habla con Kokoro.',
    },
    shortcuts: {
      toggle: 'Mostrar / ocultar Capri',
      chat: 'Abrir el chat',
      talk: 'Escuchar / detener',
    },
    gaming: {
      commentWarn:
        'Bajo tu riesgo: algunos juegos con anti-cheat pueden no llevarse bien con overlays. Capri nunca controla el juego.',
    },
    offers: {
      githubFail: 'No pude mirar GitHub ahora.',
      upToDate: 'Ya estás al día.',
      updateAsk: '¡Salió Capri v{version}! ¿Querés actualizar?',
      profileMatch: 'Ya estás en el perfil que te conviene.',
      profileBubble: 'Tu PC rinde mejor con {body}. ¿Lo aplico?',
      profileBody: 'voz {voice} y Whisper {whisper}',
      profileLightFx: ' y animaciones ligeras',
    },
    update: {
      nonePending: 'No hay una actualización pendiente.',
      download0: 'Descargando 0%…',
      verifying: 'Verificando…',
      downloading: 'Descargando {percent}%…',
      openingInstaller: 'Abriendo el instalador…',
      openFail: 'No pude abrir el instalador: {detail}',
      fail: 'No pude actualizar: {detail}. Podés bajarla desde la página del release.',
    },
    apps: {
      promoteGone: 'Ya no está en lo encontrado. Vuelve a escanear.',
      scanFail: 'No se pudo escanear: {detail}',
      invalidApp: 'Eso no sirve como app.',
      clash: 'Ya tienes «{name}». Cámbiale los alias en vez de repetirla.',
      pickProgramTitle: 'Buscar programa',
      pickFolderTitle: 'Buscar carpeta o archivo',
      filterPrograms: 'Programas y accesos directos',
      needName: 'Ponle un nombre.',
      badLink: 'Ese enlace no sirve: usa https://… o un URI como spotify:',
      appGone: 'Esa app ya no está.',
      saveFail: 'No se pudo guardar.',
    },
    action: {
      couldNot: 'No se pudo: {detail}',
      nothingToCancel: 'Nada que cancelar.',
      gameRemoved: '{name} quitado de la lista ✓',
      personaReloadOk: 'Personalidad recargada. Soy más yo que antes.',
      personaReloadFail: 'No pude releer persona.md.',
      voiceLogCopied: 'Ruta de voice.log copiada.',
      logOpened: 'Log abierto.',
      errorCopied: 'Error copiado.',
      shortcutRemoved: 'Acceso directo quitado del Escritorio.',
      shortcutCreated: 'Acceso directo creado en el Escritorio.',
      shortcutCreateFail: 'No se pudo crear el acceso directo.',
      shortcutErr: 'No se pudo crear el acceso: {detail}',
      reportCopied: 'Reporte copiado.',
      renderInvalid: 'Esa opción de pantalla no existe.',
      renderDevQuit: 'Cerré Capri. Volvé a ejecutar pnpm start para aplicar Pantalla.',
      urlBlocked: 'Esa página no está en la lista.',
      badName: 'Ese nombre no me sirve.',
      callYou: 'Te voy a llamar {name}.',
      badTime: 'Hora inválida.',
      reminderGone: 'No encontré ese recordatorio.',
      reminderMoved: 'Pasado a {when}.',
      reminderNoFixed: 'Ese recordatorio no tiene fecha fija.',
      reminderDeleted: 'Borrado: {text}.',
    },
  },
  en: {
    vcMessage: 'Microsoft Visual C++ Redistributable (x64) is missing. Install it, restart your PC, and open Capri again.',
    voiceInstalled: 'Voice installed',
    micTest: {
      'no-voice': 'Voice is not active: open Settings › Hearing & voice and check that a voice is installed.',
      'mic-off': 'The microphone is off: turn it on and try again.',
      busy: 'I am listening to something else: try again in a moment.',
      'no-audio': 'No audio came from the microphone: check your input device.',
      timeout: 'Whisper took too long to load: try again in a bit.',
      fail: 'Could not test the microphone: {detail}.',
      heard: 'Whisper heard: «{heard}»',
      quiet: 'I heard nothing: the mic barely picks up sound (check your input device).',
      noWords: 'It picked up sound but no words: speak closer and try again.',
    },
    voiceStatus: {
      voiceOff: 'Voice is off: choose VOICE again or a voice folder.',
      sidecarDown: 'The voice sidecar did not start.',
      downloading: 'Downloading voice…',
      loading: 'Loading voice…',
      ttsFailed: 'TTS did not start: check voice.log.',
      kokoroFallback: 'No OmniVoice: speaking with Kokoro.',
    },
    shortcuts: {
      toggle: 'Show / hide Capri',
      chat: 'Open chat',
      talk: 'Listen / stop',
    },
    gaming: {
      commentWarn:
        'At your own risk: some anti-cheat games may not like overlays. Capri never controls the game.',
    },
    offers: {
      githubFail: 'Could not check GitHub right now.',
      upToDate: 'You are up to date.',
      updateAsk: 'Capri v{version} is out! Update now?',
      profileMatch: 'You are already on the profile that fits your PC.',
      profileBubble: 'Your PC runs better with {body}. Apply it?',
      profileBody: '{voice} voice and Whisper {whisper}',
      profileLightFx: ' and lighter animations',
    },
    update: {
      nonePending: 'No update is pending.',
      download0: 'Downloading 0%…',
      verifying: 'Verifying…',
      downloading: 'Downloading {percent}%…',
      openingInstaller: 'Opening the installer…',
      openFail: 'Could not open the installer: {detail}',
      fail: 'Could not update: {detail}. You can download it from the release page.',
    },
    apps: {
      promoteGone: 'That is no longer in scan results. Scan again.',
      scanFail: 'Could not scan: {detail}',
      invalidApp: 'That does not work as an app.',
      clash: 'You already have «{name}». Change its aliases instead of duplicating it.',
      pickProgramTitle: 'Choose a program',
      pickFolderTitle: 'Choose a folder or file',
      filterPrograms: 'Programs and shortcuts',
      needName: 'Give it a name.',
      badLink: 'That link does not work: use https://… or a URI like spotify:',
      appGone: 'That app is no longer in the list.',
      saveFail: 'Could not save.',
    },
    action: {
      couldNot: 'Could not: {detail}',
      nothingToCancel: 'Nothing to cancel.',
      gameRemoved: '{name} removed from the list ✓',
      personaReloadOk: 'Persona reloaded. I feel more like myself.',
      personaReloadFail: 'Could not re-read persona.md.',
      voiceLogCopied: 'voice.log path copied.',
      logOpened: 'Log opened.',
      errorCopied: 'Error copied.',
      shortcutRemoved: 'Desktop shortcut removed.',
      shortcutCreated: 'Desktop shortcut created.',
      shortcutCreateFail: 'Could not create the shortcut.',
      shortcutErr: 'Could not create the shortcut: {detail}',
      reportCopied: 'Report copied.',
      renderInvalid: 'That display option does not exist.',
      renderDevQuit: 'Closed Capri. Run pnpm start again to apply Display.',
      urlBlocked: 'That page is not on the allowlist.',
      badName: 'That name does not work for me.',
      callYou: 'I will call you {name}.',
      badTime: 'Invalid time.',
      reminderGone: 'I could not find that reminder.',
      reminderMoved: 'Moved to {when}.',
      reminderNoFixed: 'That reminder has no fixed date.',
      reminderDeleted: 'Deleted: {text}.',
    },
  },
};

function uiLabels(lang) {
  return UI[lang === 'en' ? 'en' : 'es'];
}

function uiFill(template, values = {}) {
  return String(template || '').replace(/\{(\w+)\}/g, (_, key) => (
    values[key] != null ? String(values[key]) : `{${key}}`
  ));
}

module.exports = { UI, uiLabels, uiFill };