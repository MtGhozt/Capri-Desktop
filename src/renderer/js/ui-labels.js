// User-facing renderer copy (settings, bubble, side chat). Same pattern as labels.js.

const PACK = {
  es: {
    common: {
      yes: 'SÍ', no: 'NO', on: 'ACTIVO', off: 'INACTIVO', muted: 'MUTEADO', close: 'Cerrar',
      loading: 'Cargando…', confirm: 'CONFIRMAR', ready: 'LISTO', default: 'PREDETERMINADO',
      moreProviders: 'Más proveedores…', activeDot: ' · activo', fail: 'Falló.', ok: 'Listo.',
    },
    tabs: {
      model: 'Cerebro', agents: 'Agentes', memory: 'Memoria y personalidad', hearing: 'Oído y voz',
      apps: 'Mis apps', bubble: 'Apariencia', music: 'Música / Reproductor', shortcuts: 'Atajos',
      behavior: 'Comportamiento', reminders: 'Recordatorios', about: 'Acerca de',
    },
    settings: {
      title: 'Capri · Ajustes', bar: 'CAPRI.SYS // AJUSTES',
      searchPh: 'Buscar en Ajustes… (Esc borra)', searchAria: 'Buscar en Ajustes',
      closeAria: 'Cerrar ajustes', closeBtn: 'Cerrar ajustes',
    },
    bubble: {
      title: 'CAPRI.SYS // MENSAJE', you: 'TÚ >', placeholder: 'escribe algo…',
      voiceLoading: 'Cargando voz', namePh: 'Tu nombre',
      badges: {
        ONLINE: 'EN ESPERA', LISTENING: 'ESCUCHANDO', THINKING: 'PENSANDO', TALKING: 'HABLANDO',
        DORMANT: 'DORMIDA', BOOTING: 'EN ESPERA', OFFLINE: 'EN ESPERA',
      },
    },
    chat: {
      placeholder: 'Escribe un mensaje...', messageAria: 'Mensaje', sendAria: 'Enviar',
      minAria: 'Minimizar', maxAria: 'Maximizar', closeAria: 'Cerrar', soonAria: 'Pronto',
    },
    menu: {
      railOverlay: 'CAPRI.SYS // OVERLAY', railConfig: 'CAPRI.SYS // OVERLAY CONFIG',
      railApps: 'CAPRI.SYS // APPS', localLink: 'LOCAL LINK', escClose: 'CERRAR',
      renderFail: 'No se pudo dibujar esta sección: {detail}',
      voiceNotSaved: 'No se guardó la voz.', cityNotFound: 'No encontré esa ciudad',
      quick: {
        mic: 'Micrófono', audioDevice: 'Dispositivo de audio', replyMode: 'Modo de respuesta',
        provider: 'Proveedor', fixLast: 'Corregir lo último', fixBadge: 'OÍDO',
        fixCount: '{n} CORRECCIONES', saveClip: 'Guardar clip', doSomething: 'Hacer algo',
        behavior: 'Comportamiento', fixed: 'FIJO', normal: 'NORMAL', dnd: 'No molestar',
        noActiveApp: 'SIN APP ACTIVA', theme: 'Tema', openChat: 'Abrir chat', settings: 'Ajustes…',
        quit: 'Salir', priority: 'PRIORIDAD', dndMenu: 'NO MOLESTAR',
        silenceApp: 'SILENCIAR EN ESTA APP', neverSilence: 'NO SILENCIAR NUNCA',
        removeList: 'SACAR DE LA LISTA',
      },
      exit: { section: 'SALIR', quit: 'Salir' },
      memoria: {
        section: 'MEMORIA Y PERSONALIDAD', forget: 'Olvidar conversación',
        persona: 'Abrir personalidad', memory: 'Abrir memoria', reload: 'Recargar personalidad',
      },
      musica: {
        section: 'MÚSICA', player: 'Reproductor', spotifyPh: 'Client ID de Spotify',
        connect: 'CONECTAR', disconnect: 'DESCONECTAR', connected: 'CONECTADO', disconnected: 'SIN CONEXIÓN',
      },
      recordatorios: {
        section: 'RECORDATORIOS', empty: 'No hay recordatorios pendientes.', editTime: 'Editar hora',
        noticeBefore: 'Hora del evento (aviso {n} min antes)', gcal: 'Google Calendar',
        gcalTitle: 'Agregar a Google Calendar',
      },
      comportamiento: {
        lang: 'Idioma', langAuto: 'Automático (sistema)', langEs: 'Español', langEn: 'English',
        clipXbox: 'Xbox Game Bar (grabación en segundo plano en Windows)',
        tz: 'País / zona horaria', city: 'Ciudad / país (clima)', cityPh: 'Ej.: Madrid, España',
        cityEmpty: 'Vacío = sin clima ni feriados.', startup: 'Iniciar con Windows',
        deskShortcut: 'Acceso directo en Escritorio', userName: 'Tu nombre',
        timeFormat: 'Formato de hora', time12: '12 h', time24: '24 h', gaming: 'En juegos',
        gamingQuiet: 'No molestar', gamingComment: 'Comentar de vez en cuando',
        commentFreq: 'Frecuencia (min–máx)', minMin: 'Mínimo en minutos', maxMin: 'Máximo en minutos',
        musicDance: 'Bailar con música', comments: 'Comentarios', greetings: 'Saludos',
        unlockGreeting: 'Saludo al desbloquear', caresses: 'Caricias', recommendProfile: 'Recomendar perfil para mi PC',
        saveClip: 'Guardar clip', clipsFolder: 'Abrir carpeta de clips', clipsSection: 'CLIPS', behaviorSection: 'COMPORTAMIENTO',
        skillsHint: 'HABILIDADES: apagá lo que no uses. Capri deja de buscarlo y el modelo ya no lo lee (prompt más chico y rápido). «Sentir la PC» avisa si conectás o sacás auriculares/mando/celu, el cargador, CPU alta o batería baja.',
        skills: [
          ['music', 'Música'], ['reminders', 'Recordatorios'], ['pcActions', 'Acciones de PC'],
          ['quickSearch', 'Búsquedas rápidas'], ['screen', 'Mirar la pantalla'], ['pcSense', 'Sentir la PC'],
        ],
      },
      apariencia: {
        fxInactive: 'INACTIVO', fxActive: 'ACTIVO', fxFlat: 'PLANA', fxFx: 'FX',
        renderAuto: 'Automático (recomendado)', renderAutoHint: 'Usa la configuración gráfica normal de Windows.',
        renderGl: 'OpenGL (experimental)', renderGlHint: 'Si Capri se vuelve invisible o transparente, volvé a Automático.',
        renderSw: 'Sin GPU (lento)', renderSwHint: 'Dibuja por CPU; sirve como último recurso.',
      },
      voz: {
        mic: 'Micrófono', heardNothing: 'Todavía no oyó nada.', heardField: 'Lo que oyó',
        heardPh: 'la palabra que entendió mal', wakeSensAria: 'Sensibilidad de la palabra de activación',
        captureHint: 'Ctrl, Alt o Win más una tecla. Esc cancela.',
        captureFail: 'No se pudo registrar: elige otra combinación.', fixLast: 'Corregir lo último',
        micTest: 'Probar micrófono', micTestStart: 'Hablá ahora: grabo 3 segundos…',
        micTestFail: 'No pude probar el micrófono.',
        httpsFail: 'No pude bajar la voz (antivirus/proxy HTTPS). Desactivá el escaneo HTTPS un momento y tocá Reintentar arriba.',
        kokoroHint: 'Uso la voz normal: tu clon no cargó (el motivo está en el log).',
        noAudio: 'Ningún audio elegido todavía.', transcriptPh: 'Qué dice el audio (palabra por palabra)',
      },
      atajos: {
        captureHint: 'Ctrl, Alt o Win más una tecla. Esc cancela.',
        captureFail: 'No se pudo registrar: elige otra combinación.',
      },
      about: {
        diag: 'Diagnóstico', releasePage: 'Abrir página del release',
        updHint: 'Como máximo una vez cada 24 h. Si hay release nuevo, te pregunta; Actualizar ahora descarga, verifica el SHA-256 y abre el instalador.',
      },
      apps: {
        addLink: 'Añadir enlace',
        testHint: 'Escribe una orden: te digo qué haría, sin hacerlo.',
        scanBusy: 'Buscando juegos y programas…',
        scanEmpty: 'Nada todavía: escanea para ver tus juegos y programas.',
      },
    },
  },
  en: {
    common: {
      yes: 'YES', no: 'NO', on: 'ACTIVE', off: 'INACTIVE', muted: 'MUTED', close: 'Close',
      loading: 'Loading…', confirm: 'CONFIRM', ready: 'DONE', default: 'DEFAULT',
      moreProviders: 'More providers…', activeDot: ' · active', fail: 'Failed.', ok: 'Done.',
    },
    tabs: {
      model: 'Brain', agents: 'Agents', memory: 'Memory & persona', hearing: 'Hearing & voice',
      apps: 'My apps', bubble: 'Appearance', music: 'Music / player', shortcuts: 'Shortcuts',
      behavior: 'Behavior', reminders: 'Reminders', about: 'About',
    },
    settings: {
      title: 'Capri · Settings', bar: 'CAPRI.SYS // SETTINGS',
      searchPh: 'Search settings… (Esc clears)', searchAria: 'Search settings',
      closeAria: 'Close settings', closeBtn: 'Close settings',
    },
    bubble: {
      title: 'CAPRI.SYS // MESSAGE', you: 'YOU >', placeholder: 'type something…',
      voiceLoading: 'Loading voice', namePh: 'Your name',
      badges: {
        ONLINE: 'STANDBY', LISTENING: 'LISTENING', THINKING: 'THINKING', TALKING: 'SPEAKING',
        DORMANT: 'ASLEEP', BOOTING: 'STANDBY', OFFLINE: 'STANDBY',
      },
    },
    chat: {
      placeholder: 'Write a message...', messageAria: 'Message', sendAria: 'Send',
      minAria: 'Minimize', maxAria: 'Maximize', closeAria: 'Close', soonAria: 'Soon',
    },
    menu: {
      railOverlay: 'CAPRI.SYS // OVERLAY', railConfig: 'CAPRI.SYS // OVERLAY CONFIG',
      railApps: 'CAPRI.SYS // APPS', localLink: 'LOCAL LINK', escClose: 'CLOSE',
      renderFail: 'Could not render this section: {detail}',
      voiceNotSaved: 'Voice was not saved.', cityNotFound: 'I could not find that city',
      quick: {
        mic: 'Microphone', audioDevice: 'Audio input', replyMode: 'Reply mode',
        provider: 'Provider', fixLast: 'Fix last heard', fixBadge: 'HEARING',
        fixCount: '{n} FIXES', saveClip: 'Save clip', doSomething: 'Do something',
        behavior: 'Behavior', fixed: 'LOCKED', normal: 'NORMAL', dnd: 'Do not disturb',
        noActiveApp: 'NO ACTIVE APP', theme: 'Theme', openChat: 'Open chat', settings: 'Settings…',
        quit: 'Quit', priority: 'PRIORITY', dndMenu: 'DO NOT DISTURB',
        silenceApp: 'SILENCE IN THIS APP', neverSilence: 'NEVER SILENCE', removeList: 'REMOVE FROM LIST',
      },
      exit: { section: 'QUIT', quit: 'Quit' },
      memoria: {
        section: 'MEMORY & PERSONA', forget: 'Forget conversation',
        persona: 'Open persona', memory: 'Open memory', reload: 'Reload persona',
      },
      musica: {
        section: 'MUSIC', player: 'Player', spotifyPh: 'Spotify Client ID',
        connect: 'CONNECT', disconnect: 'DISCONNECT', connected: 'CONNECTED', disconnected: 'NOT CONNECTED',
      },
      recordatorios: {
        section: 'REMINDERS', empty: 'No pending reminders.', editTime: 'Edit time',
        noticeBefore: 'Event time (notice {n} min before)', gcal: 'Google Calendar',
        gcalTitle: 'Add to Google Calendar',
      },
      comportamiento: {
        lang: 'Language', langAuto: 'Automatic (system)', langEs: 'Español', langEn: 'English',
        clipXbox: 'Xbox Game Bar (background recording on Windows)',
        tz: 'Country / time zone', city: 'City / country (weather)', cityPh: 'e.g. Madrid, Spain',
        cityEmpty: 'Empty = no weather or holidays.', startup: 'Start with Windows',
        deskShortcut: 'Desktop shortcut', userName: 'Your name',
        timeFormat: 'Time format', time12: '12 h', time24: '24 h', gaming: 'In games',
        gamingQuiet: 'Do not disturb', gamingComment: 'Comment sometimes',
        commentFreq: 'Frequency (min–max)', minMin: 'Minimum minutes', maxMin: 'Maximum minutes',
        musicDance: 'Dance to music', comments: 'Comments', greetings: 'Greetings',
        unlockGreeting: 'Greeting on unlock', caresses: 'Petting', recommendProfile: 'Recommend profile for my PC',
        saveClip: 'Save clip', clipsFolder: 'Open clips folder', clipsSection: 'CLIPS', behaviorSection: 'BEHAVIOR',
        skillsHint: 'SKILLS: turn off what you do not use. Capri stops matching them and the model reads less (smaller, faster prompt). “Sense the PC” notices headphones, gamepad, phone, charger, high CPU, or low battery.',
        skills: [
          ['music', 'Music'], ['reminders', 'Reminders'], ['pcActions', 'PC actions'],
          ['quickSearch', 'Quick searches'], ['screen', 'Look at my screen'], ['pcSense', 'Sense the PC'],
        ],
      },
      apariencia: {
        fxInactive: 'OFF', fxActive: 'ON', fxFlat: 'FLAT', fxFx: 'FX',
        renderAuto: 'Automatic (recommended)', renderAutoHint: 'Uses Windows normal graphics settings.',
        renderGl: 'OpenGL (experimental)', renderGlHint: 'If Capri goes invisible or transparent, switch back to Automatic.',
        renderSw: 'No GPU (slow)', renderSwHint: 'Draws on CPU; last resort.',
      },
      voz: {
        mic: 'Microphone', heardNothing: 'Nothing heard yet.', heardField: 'What it heard',
        heardPh: 'the word it got wrong', wakeSensAria: 'Wake phrase sensitivity',
        captureHint: 'Ctrl, Alt, or Win plus a key. Esc cancels.',
        captureFail: 'Could not register: pick another combo.', fixLast: 'Fix last heard',
        micTest: 'Test microphone', micTestStart: 'Speak now: recording 3 seconds…',
        micTestFail: 'Could not test the microphone.',
        httpsFail: 'Could not download voice (antivirus/HTTPS proxy). Pause HTTPS scanning briefly and tap Retry above.',
        kokoroHint: 'Using normal voice: your clone did not load (see the log).',
        noAudio: 'No audio chosen yet.', transcriptPh: 'What the audio says (word for word)',
      },
      atajos: {
        captureHint: 'Ctrl, Alt, or Win plus a key. Esc cancels.',
        captureFail: 'Could not register: pick another combo.',
      },
      about: {
        diag: 'Diagnostics', releasePage: 'Open release page',
        updHint: 'At most once every 24 h. If a release is new, she asks; Update now downloads, verifies SHA-256, and opens the installer.',
      },
      apps: {
        addLink: 'Add link',
        testHint: 'Type a command: I say what I would do, without doing it.',
        scanBusy: 'Scanning games and programs…',
        scanEmpty: 'Nothing yet: scan to see your games and programs.',
      },
    },
  },
};

export function pickUi(lang) {
  return PACK[lang === 'en' ? 'en' : 'es'];
}

export function settingsTabs(lang) {
  const t = pickUi(lang).tabs;
  return [
    { id: 'model', label: t.model }, { id: 'agents', label: t.agents }, { id: 'memory', label: t.memory },
    { id: 'hearing', label: t.hearing }, { id: 'apps', label: t.apps }, { id: 'bubble', label: t.bubble },
    { id: 'music', label: t.music }, { id: 'shortcuts', label: t.shortcuts }, { id: 'behavior', label: t.behavior },
    { id: 'reminders', label: t.reminders }, { id: 'about', label: t.about },
  ];
}

export function fillUi(line, values = {}) {
  return String(line || '').replace(/\{(\w+)\}/g, (_, key) => (
    values[key] != null ? String(values[key]) : `{${key}}`
  ));
}

export function applyOverlayDomUi(lang) {
  document.documentElement.lang = lang === 'en' ? 'en' : 'es';
  const u = pickUi(lang);
  const b = u.bubble;
  const title = document.querySelector('.bubble__title');
  const you = document.querySelector('.bubble__you');
  const field = document.querySelector('.bubble__field');
  const voice = document.querySelector('.bubble__voice-label');
  const name = document.querySelector('.panel__input input');
  const panelBtn = document.querySelector('.panel__action');
  if (title) title.textContent = b.title;
  if (you) you.textContent = b.you;
  if (field) field.placeholder = b.placeholder;
  if (voice) voice.textContent = b.voiceLoading;
  if (name) name.setAttribute('aria-label', b.namePh);
  if (panelBtn) panelBtn.textContent = u.common.ready;
}

export function applyChatDomUi(lang) {
  const c = pickUi(lang).chat;
  const input = document.querySelector('#chat-input');
  const send = document.querySelector('#chat-send');
  const min = document.querySelector('#chat-min');
  const max = document.querySelector('#chat-max');
  const close = document.querySelector('#chat-close');
  const plus = document.querySelector('#chat-plus');
  if (input) {
    input.placeholder = c.placeholder;
    input.setAttribute('aria-label', c.messageAria);
  }
  if (send) send.setAttribute('aria-label', c.sendAria);
  if (min) min.setAttribute('aria-label', c.minAria);
  if (max) max.setAttribute('aria-label', c.maxAria);
  if (close) close.setAttribute('aria-label', c.closeAria);
  if (plus) plus.setAttribute('aria-label', c.soonAria);
}

export function applySettingsDomUi(lang) {
  const s = pickUi(lang).settings;
  document.title = s.title;
  const bar = document.querySelector('.settings__bar-left span');
  if (bar) bar.textContent = s.bar;
  const search = document.querySelector('#settings-search');
  if (search) {
    search.placeholder = s.searchPh;
    search.setAttribute('aria-label', s.searchAria);
  }
  const close = document.querySelector('#settings-close');
  const closeB = document.querySelector('#settings-close-bottom');
  if (close) close.setAttribute('aria-label', s.closeAria);
  if (closeB) closeB.textContent = s.closeBtn;
}

export const UI = PACK;