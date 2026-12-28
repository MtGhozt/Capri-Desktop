// User-facing renderer copy (settings, bubble, side chat). Same pattern as labels.js.

const PACK = {
  es: {
    common: {
      yes: 'SÍ', no: 'NO', on: 'ACTIVO', off: 'INACTIVO', muted: 'MUTEADO', close: 'Cerrar',
      loading: 'Cargando…', confirm: 'CONFIRMAR', ready: 'LISTO', default: 'PREDETERMINADO',
      tzAuto: 'Automático (Windows)', settingsLoadFail: 'No pude cargar los ajustes.',
      capture: 'PULSA LA COMBINACIÓN…', change: 'CAMBIAR', copy: 'COPIAR', copied: 'COPIADO',
      save: 'GUARDAR', saved: 'GUARDADO', deleted: 'BORRADO', author: 'Autor',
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
      tags: {
        oido: 'OÍDO', despierta: 'DESPIERTA', pregunta: 'PREGUNTA',
        cerrado: 'CERRADO', abierto: 'ABIERTO', sistema: 'SISTEMA',
      },
      offlineLines: [
        'El enlace murió, choom. Enciende LM Studio antes de hablarme.',
        'No hay cerebro en el cable. LM Studio está offline — no me dejes colgando.',
        'La red está callada. Prende el stack local e inténtalo otra vez.',
      ],
    },
    chat: {
      placeholder: 'Escribe un mensaje...', messageAria: 'Mensaje', sendAria: 'Enviar',
      minAria: 'Minimizar', maxAria: 'Maximizar', closeAria: 'Cerrar',
    },
    menu: {
      railOverlay: 'CAPRI.SYS // OVERLAY', railConfig: 'CAPRI.SYS // OVERLAY CONFIG',
      railApps: 'CAPRI.SYS // APPS', localLink: 'LOCAL LINK', escClose: 'CERRAR',
      renderFail: 'No se pudo dibujar esta sección: {detail}',
      voiceNotSaved: 'No se guardó la voz.', cityNotFound: 'No encontré esa ciudad',
      reply: { voice: 'VOZ', blips: 'BLIPS', silent: 'SILENCIO' },
      close: { graceful: 'CON CUIDADO', ask: 'PREGUNTAR', force: 'FORZAR' },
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
        none: 'NINGUNO',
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
        appRulesSection: 'REGLAS POR APP',
        appRulesHint: 'Cuando una de estas apps está al frente en el mismo monitor, Capri hace lo que elijas.',
        appRulesEmpty: 'Sin reglas todavía. Elegí un programa o agregá la app que estaba al frente.',
        appRulesPick: 'Elegir programa…', appRulesAddCurrent: 'Agregar {name}',
        appRulesNoCurrent: 'Abrí primero otra app para agregarla desde acá.',
        appRuleShow: 'Mostrar', appRuleHide: 'Ocultar', appRuleSleep: 'Dormir',
        appRuleAny: 'Siempre', appRuleMax: 'Maximizada', appRuleDelete: 'Quitar',
        skills: [
          ['music', 'Música'], ['reminders', 'Recordatorios'], ['pcActions', 'Acciones de PC'],
          ['quickSearch', 'Búsquedas rápidas'], ['screen', 'Mirar la pantalla'], ['pcSense', 'Sentir la PC'],
        ],
      },
      apariencia: {
        section: 'APARIENCIA', noGpu: 'SIN GPU',
        appFx: 'Animaciones de apps', msgFx: 'Caja de mensaje', display: 'Pantalla',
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
        refMissingWav: 'Falta elegir el audio', refMissingTranscript: 'Falta escribir lo que dice el audio',
      },
      atajos: {
        captureHint: 'Ctrl, Alt o Win más una tecla. Esc cancela.',
        captureFail: 'No se pudo registrar: elige otra combinación.',
      },
      about: {
        section: 'ACERCA DE', community: 'Comunidad', dev: 'Desarrollo', donate: 'Donar', other: 'Otros',
        diag: 'Diagnóstico', releasePage: 'Abrir página del release', copyReport: 'Copiar reporte',
        updates: 'Actualizaciones', checkOpenYes: 'Buscar al abrir: SÍ', checkOpenNo: 'Buscar al abrir: NO',
        updating: 'Actualizando…', updateNow: 'Actualizar ahora (v{version})',
        currentVer: 'Versión actual: v{version}', checkNow: 'Buscar actualizaciones',
        updateRestart: 'Actualizar y reiniciar', statusIdle: 'Listo para comprobar.',
        statusChecking: 'Buscando actualizaciones…', statusUpToDate: 'Estás al día (v{version}).',
        statusAvailable: 'Actualización disponible: v{version}', statusVerifying: 'Verificando SHA-256…',
        statusInstalling: 'Instalando y reiniciando…', notesTitle: 'Notas del release',
        noNotes: 'Sin notas de versión.',
        diagFail: 'No se pudo revisar.', copyFail: 'No se pudo copiar.', updateFail: 'No pude actualizar.',
        updHint: 'Como máximo una vez cada 24 h. Si hay release nuevo, te pregunta; Actualizar y reiniciar descarga, verifica el SHA-256 y abre el instalador.',
      },
      apps: {
        addLink: 'Añadir enlace',
        testHint: 'Escribe una orden: te digo qué haría, sin hacerlo.',
        scanBusy: 'Buscando juegos y programas…',
        scanEmpty: 'Nada todavía: escanea para ver tus juegos y programas.',
        back: '◀ Volver al menú', empty: 'SIN APPS TODAVÍA', noAlias: 'sin alias', alias: 'alias',
        addSection: 'AÑADIR', pickProgram: 'Buscar programa…', pickProgramVal: 'PROGRAMA / ACCESO DIRECTO',
        pickFolder: 'Agregar carpeta o archivo', pickFolderVal: 'CARPETA / ARCHIVO',
        testSection: 'PROBAR COMANDO', testPh: 'abre Discord y YouTube',
        foundSection: 'ENCONTRADO EN ESTA PC', rescan: 'Volver a escanear', scanning: 'ESCANEANDO…', never: 'NUNCA', agoPrefix: 'HACE ',
        agoMin: '{n} MIN', agoH: '{n} H', agoDays: '{n} DÍAS',
        filterPh: 'Filtrar {n}…', noFilterHits: 'Nada con ese nombre.', moreHits: 'y {n} más: filtra para verlos.',
        addToApps: 'AÑADIR A MIS APPS', added: 'AÑADIDA: {name}', saved: 'GUARDADA: {name}', removed: 'BORRADA: {name}',
        myApps: 'Mis apps', appsCount: '{n} APPS', aliasLabel: 'Alias',
        aliasPh: 'otros nombres, separados por comas', closeExplorer: 'Al cerrar: solo sus ventanas. Windows sigue igual.',
        closeNone: 'Sin proceso: esta no la puedo cerrar.', nameField: 'Nombre', urlField: 'URL',
        namePh: 'Twitch', urlPh: 'https://www.twitch.tv', addBtn: 'AÑADIR',
        closeLabel: 'Al cerrar', deleteBtn: 'BORRAR', linkBadge: 'ENLACE', startCount: 'INICIO',
        whatProcess: 'proceso: {value}', whatDir: 'lo que corra en: {value}', whatWindow: 'la ventana «{value}»',
      },
      cerebro: {
        section: 'CEREBRO', recommended: ' · recomendado',
        groups: { free: 'Gratis', limited: 'Gratis con límite', paid: 'De pago' },
        priority: 'Prioridad', priorityHint: 'Orden en que Capri prueba los cerebros',
        active: 'Activo', off: 'Apagado', needKey: 'Pegá una key primero',
        key: 'Key', model: 'Modelo', keySavedPh: 'key guardada: pega otra para cambiarla', keyPastePh: 'Pega tu key',
        modelExactPh: 'nombre exacto del modelo', getKey: 'Conseguir key · {label}',
        probe: 'Probar', removeKey: 'Quitar key', probeFail: 'No se pudo probar.',
        probeOk: 'Listo, {name} contesta.',
        agentsTitle: 'Agentes instalados', agentsPwsh: 'Se instalan desde cualquier ventana de PowerShell.',
        notInstalled: 'No instalado', notFoundCmd: 'No encontrado, copiá el comando de al lado.',
        activated: '{name} activado', deactivated: '{name} desactivado',
        copyCmdTitle: 'Seleccioná y copiá el comando', copy: 'Copiar', copied: 'Copiado',
        installedToggle: 'Instalado · clic para activar/apagar',
        notInstalledCopy: 'No instalado · copiá el comando', cursorHint: ' · El editor Cursor solo no alcanza.',
        shareScreen: 'Enviar mi pantalla cuando le pida mirar',
        autoLook: 'Mirar sola de vez en cuando', shareMemory: 'Enviar lo que recuerda de mí',
        privacyOnVision: 'Con «mirá mi pantalla» te mando una foto JPEG (solo memoria) a este cerebro.',
        privacyOnNoVision: 'Este cerebro no ve imágenes; con Gemini sí. Activá el interruptor igual para cuando cambies.',
        privacyOff: 'Apagados, a la nube solo va lo que le escribes. En tu PC (LM Studio / Ollama) nada sale.',
      },
      agentes: {
        section: 'AGENTES', notFound: 'NO ENCONTRADO', installed: 'INSTALADO', notInstalled: 'NO INSTALADO',
        install: 'INSTALAR', remove: 'QUITAR', hooksRemoved: '{name}: hooks quitados.',
        hooksInstalled: '{name}: hooks instalados. Reiniciá el agente.', fail: 'No se pudo.',
        failAgent: 'No se pudo con {name}.', empty: 'No encontré agentes compatibles en esta PC.',
        hint: 'Codex pide confiar en los hooks con /hooks. Los demás los cargan al reiniciar.',
      },
      atajos: {
        section: 'ATAJOS', saved: 'GUARDADA: {accel}', badCombo: 'Esa no sirve.', saveFail: 'No se pudo guardar.',
        openConfig: 'Abrir config.json', edit: 'EDITAR',
      },
      helpUi: { title: 'Cómo se hace', copy: 'COPIAR', copied: 'COPIADO' },
      panel: {
        updateNow: 'Actualizar ahora', updatePage: 'Abrir página', updateLater: 'Más tarde', updateSkip: 'Saltar esta versión',
        profileApply: 'Aplicar', profileLater: 'Ahora no', quitYes: 'Sí', quitNo: 'No',
      },
      vozPanel: {
        audioSection: 'AUDIO', hearingSection: 'OÍDO Y VOZ', defaultMic: 'Predeterminado',
        inputDevice: 'Dispositivo de entrada', wakeLevel: 'Sensibilidad de la palabra',
        wakeLow: 'BAJA', wakeNormal: 'NORMAL', wakeHigh: 'ALTA', reply: 'Respuesta',
        voiceFolder: 'Carpeta de voz', noFolder: 'SIN CARPETA', installing: 'Instalando…', retry: 'Reintentar',
        voiceOk: 'Voz ya instalada ✓', installVoice: 'Instalar voz', cancel: 'Cancelar', reinstall: 'Reinstalar',
        omniCheck: ' OmniVoice (mejor con GPU NVIDIA)', omniDetected: 'GPU NVIDIA detectada: se instala OmniVoice.',
        installVc: 'Instalar VC++ x64', installPython: 'Bajar Python 3.11', downloading: 'Descargando…',
        showDetails: 'Ver detalles', hideDetails: 'Ocultar detalles', copyDetails: 'Copiar detalles',
        activeVoice: 'Voz activa: {source}', defaultVoice: 'Voz por defecto',
        yourVoice: 'Tu voz ({file})', installHint: 'Instalá la voz con un clic, o elegí una carpeta con server.py y setup.ps1.',
        useMyVoice: 'Usar mi propia voz…', saveVoice: 'GUARDAR VOZ',
        refStep1: '1) Elegí tu audio .wav (5–15 s)', refFile: 'Archivo: {name}',
        refStep2: '2) Qué dice el audio (palabra por palabra)', loadTxt: 'Cargar .txt',
        savedIn: 'Se guarda en: {dir}', heardTag: 'OYÓ', meant: 'Lo que quise decir', meantPh: 'cómo se lee',
        noFixes: 'SIN CORRECCIONES', deleteFix: 'Borrar', deleteFixAria: 'Borrar {heard}',
        sensitivity: 'Sensibilidad', wakeHint: 'Más alto: menos falsas alarmas, pero hay que decir «{phrase}» más claro.',
        talkKey: 'Tecla para hablar', fixLast: 'Corregir lo último', fixesCount: '{n} CORRECCIONES',
        micTest: 'Probar micrófono', micListening: 'ESCUCHANDO…', micRecord: 'GRABAR 3 s',
        pauseCut: 'Pausa antes de cortar', pauseShort: 'CORTA · 0.8 s', pauseNormal: 'NORMAL · 1.4 s', pauseLong: 'LARGA · 2.2 s',
        namePh: 'cómo te llamo',
      },
    },
  },
  en: {
    common: {
      yes: 'YES', no: 'NO', on: 'ACTIVE', off: 'INACTIVE', muted: 'MUTED', close: 'Close',
      loading: 'Loading…', confirm: 'CONFIRM', ready: 'DONE', default: 'DEFAULT',
      tzAuto: 'Automatic (Windows)', settingsLoadFail: 'Could not load settings.',
      capture: 'PRESS THE COMBO…', change: 'CHANGE', copy: 'COPY', copied: 'COPIED',
      save: 'SAVE', saved: 'SAVED', deleted: 'DELETED', author: 'Author',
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
      tags: {
        oido: 'HEARD', despierta: 'WAKE', pregunta: 'QUESTION',
        cerrado: 'CLOSED', abierto: 'OPENED', sistema: 'SYSTEM',
      },
      offlineLines: [
        "Link's dead, choom. Fire up LM Studio before you ping me.",
        "No brain on the wire. LM Studio's offline — don't leave me hanging.",
        "Net's quiet. Spin the local stack and try me again.",
      ],
    },
    chat: {
      placeholder: 'Write a message...', messageAria: 'Message', sendAria: 'Send',
      minAria: 'Minimize', maxAria: 'Maximize', closeAria: 'Close',
    },
    menu: {
      railOverlay: 'CAPRI.SYS // OVERLAY', railConfig: 'CAPRI.SYS // OVERLAY CONFIG',
      railApps: 'CAPRI.SYS // APPS', localLink: 'LOCAL LINK', escClose: 'CLOSE',
      renderFail: 'Could not render this section: {detail}',
      voiceNotSaved: 'Voice was not saved.', cityNotFound: 'I could not find that city',
      reply: { voice: 'VOICE', blips: 'BLIPS', silent: 'SILENT' },
      close: { graceful: 'CAREFUL', ask: 'ASK', force: 'FORCE' },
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
        none: 'NONE',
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
        appRulesSection: 'APP RULES',
        appRulesHint: 'When one of these apps is in front on the same monitor, Capri does what you choose.',
        appRulesEmpty: 'No rules yet. Pick a program or add the app that was in front.',
        appRulesPick: 'Pick program…', appRulesAddCurrent: 'Add {name}',
        appRulesNoCurrent: 'Focus another app first to add it from here.',
        appRuleShow: 'Show', appRuleHide: 'Hide', appRuleSleep: 'Sleep',
        appRuleAny: 'Always', appRuleMax: 'Maximized', appRuleDelete: 'Remove',
        skills: [
          ['music', 'Music'], ['reminders', 'Reminders'], ['pcActions', 'PC actions'],
          ['quickSearch', 'Quick searches'], ['screen', 'Look at my screen'], ['pcSense', 'Sense the PC'],
        ],
      },
      apariencia: {
        section: 'APPEARANCE', noGpu: 'NO GPU',
        appFx: 'App animations', msgFx: 'Message box FX', display: 'Display',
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
        refMissingWav: 'Pick the audio first', refMissingTranscript: 'Type what the audio says',
      },
      atajos: {
        captureHint: 'Ctrl, Alt, or Win plus a key. Esc cancels.',
        captureFail: 'Could not register: pick another combo.',
      },
      about: {
        section: 'ABOUT', community: 'Community', dev: 'Development', donate: 'Donate', other: 'Other',
        diag: 'Diagnostics', releasePage: 'Open release page', copyReport: 'Copy report',
        updates: 'Updates', checkOpenYes: 'Check on open: YES', checkOpenNo: 'Check on open: NO',
        updating: 'Updating…', updateNow: 'Update now (v{version})',
        currentVer: 'Current version: v{version}', checkNow: 'Check for updates',
        updateRestart: 'Update & Restart', statusIdle: 'Ready to check.',
        statusChecking: 'Checking for updates…', statusUpToDate: 'You are up to date (v{version}).',
        statusAvailable: 'Update available: v{version}', statusVerifying: 'Verifying SHA-256…',
        statusInstalling: 'Installing and restarting…', notesTitle: 'Release notes',
        noNotes: 'No release notes provided.',
        diagFail: 'Could not check.', copyFail: 'Could not copy.', updateFail: 'Could not update.',
        updHint: 'At most once every 24 h. If a release is new, she asks; Update & Restart downloads, verifies SHA-256, and opens the installer.',
      },
      apps: {
        addLink: 'Add link',
        testHint: 'Type a command: I say what I would do, without doing it.',
        scanBusy: 'Scanning games and programs…',
        scanEmpty: 'Nothing yet: scan to see your games and programs.',
        back: '◀ Back to menu', empty: 'NO APPS YET', noAlias: 'no aliases', alias: 'alias',
        addSection: 'ADD', pickProgram: 'Find a program…', pickProgramVal: 'PROGRAM / SHORTCUT',
        pickFolder: 'Add folder or file', pickFolderVal: 'FOLDER / FILE',
        testSection: 'TEST COMMAND', testPh: 'open Discord and YouTube',
        foundSection: 'FOUND ON THIS PC', rescan: 'Scan again', scanning: 'SCANNING…', never: 'NEVER', agoPrefix: '',
        agoMin: '{n} MIN', agoH: '{n} H', agoDays: '{n} DAYS',
        filterPh: 'Filter {n}…', noFilterHits: 'Nothing with that name.', moreHits: 'and {n} more: filter to see them.',
        addToApps: 'ADD TO MY APPS', added: 'ADDED: {name}', saved: 'SAVED: {name}', removed: 'REMOVED: {name}',
        myApps: 'My apps', appsCount: '{n} APPS', aliasLabel: 'Aliases',
        aliasPh: 'other names, comma-separated', closeExplorer: 'On close: only its windows. Windows stays as is.',
        closeNone: 'No process: I cannot close this one.', nameField: 'Name', urlField: 'URL',
        namePh: 'Twitch', urlPh: 'https://www.twitch.tv', addBtn: 'ADD',
        closeLabel: 'On close', deleteBtn: 'DELETE', linkBadge: 'LINK', startCount: 'START',
        whatProcess: 'process: {value}', whatDir: 'anything in: {value}', whatWindow: 'window "{value}"',
      },
      cerebro: {
        section: 'BRAIN', recommended: ' · recommended',
        groups: { free: 'Free', limited: 'Free with limits', paid: 'Paid' },
        priority: 'Priority', priorityHint: 'Order in which Capri tries brains',
        active: 'Active', off: 'Off', needKey: 'Paste a key first',
        key: 'Key', model: 'Model', keySavedPh: 'key saved: paste another to replace', keyPastePh: 'Paste your key',
        modelExactPh: 'exact model name', getKey: 'Get key · {label}',
        probe: 'Test', removeKey: 'Remove key', probeFail: 'Could not test.',
        probeOk: 'Done, {name} responds.',
        agentsTitle: 'Installed agents', agentsPwsh: 'Install from any PowerShell window.',
        notInstalled: 'Not installed', notFoundCmd: 'Not found; copy the command beside it.',
        activated: '{name} enabled', deactivated: '{name} disabled',
        copyCmdTitle: 'Select and copy the command', copy: 'Copy', copied: 'Copied',
        installedToggle: 'Installed · click to enable/disable',
        notInstalledCopy: 'Not installed · copy the command', cursorHint: ' · The Cursor editor alone is not enough.',
        shareScreen: 'Send my screen when it asks to look',
        autoLook: 'Look on its own sometimes', shareMemory: 'Send what it remembers about me',
        privacyOnVision: 'With “look at my screen” I send a JPEG snapshot (memory only) to this brain.',
        privacyOnNoVision: 'This brain cannot see images; Gemini can. Turn the switch on anyway for when you switch.',
        privacyOff: 'Off means only what you type goes to the cloud. On your PC (LM Studio / Ollama) nothing leaves.',
      },
      agentes: {
        section: 'AGENTS', notFound: 'NOT FOUND', installed: 'INSTALLED', notInstalled: 'NOT INSTALLED',
        install: 'INSTALL', remove: 'REMOVE', hooksRemoved: '{name}: hooks removed.',
        hooksInstalled: '{name}: hooks installed. Restart that agent.', fail: 'Could not.',
        failAgent: 'Could not with {name}.', empty: 'No compatible agents found on this PC.',
        hint: 'Codex asks you to trust hooks with /hooks. The others load them on restart.',
      },
      atajos: {
        section: 'SHORTCUTS', saved: 'SAVED: {accel}', badCombo: 'That combo does not work.', saveFail: 'Could not save.',
        openConfig: 'Open config.json', edit: 'EDIT',
      },
      helpUi: { title: 'How it works', copy: 'COPY', copied: 'COPIED' },
      panel: {
        updateNow: 'Update now', updatePage: 'Open page', updateLater: 'Later', updateSkip: 'Skip this version',
        profileApply: 'Apply', profileLater: 'Not now', quitYes: 'Yes', quitNo: 'No',
      },
      vozPanel: {
        audioSection: 'AUDIO', hearingSection: 'HEARING & VOICE', defaultMic: 'Default',
        inputDevice: 'Input device', wakeLevel: 'Wake phrase sensitivity',
        wakeLow: 'LOW', wakeNormal: 'NORMAL', wakeHigh: 'HIGH', reply: 'Reply',
        voiceFolder: 'Voice folder', noFolder: 'NO FOLDER', installing: 'Installing…', retry: 'Retry',
        voiceOk: 'Voice installed ✓', installVoice: 'Install voice', cancel: 'Cancel', reinstall: 'Reinstall',
        omniCheck: ' OmniVoice (best with NVIDIA GPU)', omniDetected: 'NVIDIA GPU detected: installing OmniVoice.',
        installVc: 'Install VC++ x64', installPython: 'Download Python 3.11', downloading: 'Downloading…',
        showDetails: 'Show details', hideDetails: 'Hide details', copyDetails: 'Copy details',
        activeVoice: 'Active voice: {source}', defaultVoice: 'Default voice',
        yourVoice: 'Your voice ({file})', installHint: 'Install voice in one click, or pick a folder with server.py and setup.ps1.',
        useMyVoice: 'Use my own voice…', saveVoice: 'SAVE VOICE',
        refStep1: '1) Pick your .wav audio (5–15 s)', refFile: 'File: {name}',
        refStep2: '2) What the audio says (word for word)', loadTxt: 'Load .txt',
        savedIn: 'Saved in: {dir}', heardTag: 'HEARD', meant: 'What I meant', meantPh: 'how it should read',
        noFixes: 'NO FIXES YET', deleteFix: 'Delete', deleteFixAria: 'Delete {heard}',
        sensitivity: 'Sensitivity', wakeHint: 'Higher: fewer false alarms, but say «{phrase}» more clearly.',
        talkKey: 'Push-to-talk key', fixLast: 'Fix last heard', fixesCount: '{n} FIXES',
        micTest: 'Test microphone', micListening: 'LISTENING…', micRecord: 'RECORD 3 s',
        pauseCut: 'Pause before cut-off', pauseShort: 'SHORT · 0.8 s', pauseNormal: 'NORMAL · 1.4 s', pauseLong: 'LONG · 2.2 s',
        namePh: 'what should I call you',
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
  if (input) {
    input.placeholder = c.placeholder;
    input.setAttribute('aria-label', c.messageAria);
  }
  if (send) send.setAttribute('aria-label', c.sendAria);
  if (min) min.setAttribute('aria-label', c.minAria);
  if (max) max.setAttribute('aria-label', c.maxAria);
  if (close) close.setAttribute('aria-label', c.closeAria);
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