# Capri — Roadmap (actualizado 2026-11-30)

Upstream de referencia: mochiiwuff/capri-desktop v0.4.0 (`bde7b42`). Nunca push a upstream. Traer cosas por partes (port manual o cherry-pick), no merge completo.

Varias ideas de velocidad, PC y juego vienen de **Capri 1.0.3** (referencia; solo ideas, sin código) — ver también [`THIRD_PARTY.md`](THIRD_PARTY.md).

## Hecho

Resumen de lo cerrado (el detalle está en el historial de git y en el CHANGELOG):

- **Fase 3 — Voz y overlay:** OmniVoice con voz clonada y Kokoro de respaldo, blips, wake "Hey Capri", menú por secciones estilo CP2077, temas CYBERPUNK / CAPRI, clips NVIDIA (Alt+F10), liberar VRAM en reposo, descanso en la barra de tareas e "Iniciar con Windows".
- **Fase 4 — Acciones en la PC:** corrector de lo que oye mal, conversación sin wake word, motor de apps ("abre / cierra X", "abre X y Y"), escaneo de Steam/Epic/GOG/Inicio, animaciones al abrir y cerrar, música con Namida y Spotify, energía con confirmación, modo dron, caja `CAPRI.SYS // MENSAJE`, caricias y saludos.
- **Fase 5 — Cerebro fácil:** tarjetas de Cerebro (gratis con key, en tu PC, tu propia key), "Probar", keys solo locales y README reescrito para empezar sin código.
- **Fase 6 — Hecho:** hooks de agentes (Claude Code, Codex, Antigravity, Cursor y OpenCode), "Usar mi agente instalado", ver la pantalla a pedido con consentimiento, detección de juegos con No molestar y proveedores con key.
- **Fixes 0.2.x — Hecho:** 0.2.2 (aviso de VC++ faltante, barra "Cargando voz", "Modo juego" → "No molestar" + ayuda "?", OpenGL experimental, etiquetas de Mis apps); 0.2.4 (Diagnóstico en Acerca de con "Copiar detalles de error" y "Abrir log"); 0.2.5 (varios comandos en una frase, CLIs fuera del PATH, Spotify con más frases y reintentos, voz que cae a Kokoro en GPUs débiles y contexto sin charla vieja); 0.2.6 (hora local elegible, timers y recordatorios persistentes con aviso en burbuja y voz, primera descarga de voz explicada); **0.2.7 publicada** (`v0.2.7`: Gemini vuelve a `gemini-flash-lite-latest` y corrige configs guardadas, el modelo dice qué proveedor/modelo lo hace funcionar, CUDA forward-compatible para clonar voz, voz personalizada en 2 pasos claros, aviso hablado de recordatorios más firme si falla el TTS).
- **0.2.8 — Hecho:** clima y feriados por ciudad (Open-Meteo + Nager.Date); recordatorios editables con aviso antes y formato 12h/24h; limpieza de Ajustes; clip sin NVIDIA (Xbox Game Bar / Win+Alt+G); "mirá mi pantalla" por el monitor de la ventana activa; fixes de instalación de voz y lock de voz clonada.
- **0.3.1 — Hecho:** agregar recordatorios con fecha a Google Calendar sin login ni API (botón en Ajustes y comando por chat/voz con el enlace `action=TEMPLATE`); «¿qué sabés hacer?» / «ayuda» responde local con un resumen de sus comandos; búsquedas rápidas por voz en Google y Spotify (solo abren la búsqueda); Ajustes cierra y a los 60 s libera la RAM del renderer. Login real con OAuth queda como idea.
- **0.4.0 — Hecho:** actualización con un clic (SHA-256), acciones rápidas sin modelo, Sentir la PC (dispositivos, cargador, CPU, batería), interruptores por habilidad, Whisper y modelo local de LM Studio en reposo, Ctrl+F y «Probar micrófono» en Ajustes. Detalle en el CHANGELOG.
- **0.4.1 — Hecho:** descarga de voz con truststore (antivirus/proxy) + error/Reintentar sin colgarse en «descargando»; OmniVoice sin triton en Windows; menos RAM en reposo (torch/Kokoro/Whisper); README/SOPORTE al día con 0.4.0.

Queda abierto de la Fase 6: Anthropic y Grok como proveedores propios, la guía corta por opción y leer el estado del juego.

## Siguiente

### 0.2.9 — El chat hace cosas en la PC (P2, publicada, v0.2.9)

- **Hecho:** acciones de PC (volumen, ajustes de Windows, tema, batería/disco/RAM/IP); recorte de pantalla; ordenar ventanas (izq/der/max/min/restaurar, varias a la vez con una sola respuesta); buscar archivos en carpetas del usuario; fix de colisiones de comandos y "callate"; versión visible en Capri (chat y Ajustes).

### 0.2.10 — Arreglos de voz (publicada)

- **Hecho:** sin la casilla OmniVoice la voz va directo a la normal (sin «Cargando voz…» ni aviso de Torch); con dos Capri abiertos o un proceso de voz colgado se espera y se usa la voz clonada; reinstalar la voz desde Ajustes ya arregla la clonada y el aviso dice qué hacer (marcar OmniVoice, requiere NVIDIA); la risa suena a «ja, ja, ja».

### 0.2.11 — Juegos y privacidad (publicada)

- **Hecho:** Capri no aparece ni bloquea el mouse en juegos (también Minecraft); el campo de ciudad ya no muestra un ejemplo con ubicación real; interruptor en Ajustes para el acceso directo del escritorio; arreglos de modelo local y confirmación de Salir; se quitó el interruptor inerte «Dron en No molestar» de Ajustes.

### 0.2.12 — Hotfix detección de juegos (publicada)

- **Hecho:** Discord/Spotify y apps normales fuera de la detección de juegos; No molestar siempre obedece el toggle manual; Ajustes › Oído sin freeze al abrir; «poné música» / «una canción» sin título = start/resume.

### 0.3.0 — Velocidad, juegos, música y refactor (publicada, v0.3.0)

- **Hecho:** TTS por frase: Main corta por oración (`speak.js`) y el sidecar sintetiza N+1 mientras suena N (`_synth_loop` / `_play_loop`, prefetch 2).
- **Hecho:** Primera frase más corta: el primer `speak` del turno sale al cerrar oración o al primer coma ~25 chars (sin hold); el resto sigue empaquetando.
- **Hecho:** Tiempos en el log: etapas de la respuesta y tiempo hasta el primer audio, de punta a punta.
- **Hecho:** Ajustes con indicador de carga al abrir («Cargando…» hasta que llega getMenu).
- **Hecho:** Spotify confirma que la canción arrancó (~2.5 s); si no, «No arrancó en Spotify, ¿lo abro?».
- **Hecho:** Instalación: timeout de descarga colgada (60 s sin bytes) con mensaje + Reintentar, y progreso real por archivo (nombre + %).
- **Hecho:** Perfil automático según tu PC: al arrancar (y desde Ajustes › Comportamiento) recomienda OmniVoice CUDA vs Kokoro, tamaño de Whisper y animaciones ligeras. No cambia nada sola: Aplicar / Ahora no.
- **Hecho:** OmniVoice nunca cae a CPU por falta de VRAM: pasa directo a Kokoro.
- **Hecho:** En juegos: selector No molestar / Comentar de vez en cuando (`gaming.mode` quiet|comment). Comment = click-through + voz ~8 min, sin foco; No molestar manual gana. Aviso anti-cheat una vez. Denylist (Zoom/Teams/Slack/Discord/Spotify/…) y desbloqueo inmediato en focus-lost.
- **Hecho:** YouTube Music como tercer reproductor en Ajustes › Música (sin login ni API).
- **Hecho:** «Mirá mi pantalla» no abre el recorte; filtro de alucinaciones de Whisper («¡Suscríbete!», «gracias por ver»).
- **Hecho:** Refactor modular de `main.js`, `menu.js`, `fx.js`, `app.js` y `voice/server.py` + `docs/ARCHITECTURE.md` + tests de grafo/efectos/límites.

### 0.3.1 — Calendario, ayuda y búsquedas rápidas (publicada, v0.3.1)

- **Hecho:** recordatorios con fecha y hora se agregan a Google Calendar sin login ni API: botón en Ajustes › Recordatorios y «agregalo a mi calendario» / «ponelo en Google Calendar» por chat o voz (el más reciente o el que nombres). Es el enlace `action=TEMPLATE` con título, fechas en UTC y detalle «Recordatorio creado con Capri»; los timers de cuenta regresiva no lo tienen. Las burbujas y avisos de voz de Capri siguen igual.
- **Hecho:** «¿Qué sabés hacer?» / «qué podés hacer» / «ayuda» / «en qué me ayudás» responde local, sin modelo, con 4–6 líneas cortas armadas desde los comandos que existen (recordatorios + Google Calendar, música, PC, búsquedas, modo juego).
- **Hecho:** búsquedas rápidas por voz: «buscame X en Google» abre `google.com/search?q=X`; «buscame X en Spotify» usa `spotify:search:X` y cae a `open.spotify.com/search/X` si la app no está. Solo abre la búsqueda, sin leer resultados; sin X pregunta qué buscar.
- **Hecho:** Ajustes oculto 1 minuto se destruye para liberar RAM del renderer (se recrea al abrir); no se toca el overlay ni el chat; si hay edits sin guardar, no se destruye.
- **Más adelante:** login real de Google (OAuth) para crear el evento sin abrir el navegador; por ahora queda como idea.

### 0.4.0 — PC, habilidades y reposo (v0.4.0)

- **Hecho (Bloque 1):** actualizar con un clic: instalador de GitHub verificado con SHA-256 (update-install.js).
- **Hecho (Bloque 2):** acciones rápidas sin LLM (quick-command.js / quick-run.js): PC lenta, internet, inicio, ventana perdida, brillo, ajustes; liberar espacio y winget preguntan antes.
- **Hecho (Bloque 3):** overlay recupera un click-through trabado al arrancar y Ajustes protege campos sin guardar.
- **Hecho (Bloque 4):** Sentir la PC (pc-sense.js): CPU cada 20 s y dispositivos/batería cada 60 s, sin modelo; dispositivos y cargador (pausa 10 min), CPU >90 % ×2 y batería <15 % (pausa 30 min); en pausa con juego/No molestar, DORMANT o hablando.
- **Hecho (Bloque 4):** config.skills (skills.js): Música, Recordatorios, Acciones de PC, Búsquedas rápidas, Mirar la pantalla y Sentir la PC; apagada = sin matcher/watcher y sin sus instrucciones en el prompt.
- **Hecho (Bloque 4):** reposo: Whisper se descarga a los 10 min sin transcribir y recarga perezosa (voice/stt_idle.py); el modelo de LM Studio que cargó Capri se descarga a los 30 min (idle-sleep.js, llm.idleUnloadMin).
- **Hecho (Bloque 4):** Ajustes con Ctrl+F (filtra todas las pestañas, Esc borra) y «Probar micrófono» (~3 s, muestra lo que oyó Whisper).
- **No verificado a ojo/oído:** hardware real (dispositivos, cargador, CPU), micrófono/Whisper, LM Studio, y la UI de Ajustes.

### 0.4.1 — Voz robusta y menos RAM (v0.4.1)

- **Hecho:** descargas de voz vía almacén de certificados de Windows (`truststore`, auto-install en venvs viejos); fallo de Kokoro → aviso + Reintentar, sin colgarse en «descargando».
- **Hecho:** OmniVoice en Windows sin triton (`TORCHDYNAMO_DISABLE`).
- **Hecho:** menos RSS en reposo: torch solo si OmniVoice corre; Kokoro lazy en ruta Omni; Whisper ~5 s después de listo.
- **Hecho:** README y SOPORTE al día con 0.4.0 (y tip de antivirus/proxy).

### 0.4.2 — Chat con Capri al lado (en progreso)

- **En progreso (idea de la comunidad; arte en [`docs/media/capri-chat.png`](docs/media/capri-chat.png), por **panconmayonesa**):** ventana de chat aparte con Capri en el **borde superior**; mismo turno y proveedor de Cerebro que la burbuja (sin segundo pipeline). Bloques ``` con botón **Copiar** (sin resaltado de sintaxis). Abrir desde menú, bandeja o voz; respuestas habladas cortas en ese chat.

## Próximo, por prioridad

### P1 — Estabilidad (versiones chicas de fixes)

- Probar el fix de "Mirá mi pantalla" en una PC con dos monitores (código ya en 0.2.8).
- Que el wake word no interfiera con audífonos Bluetooth.

### P2 — Que el chat haga cosas en la PC (idea de upstream `cb33e87`)

- **Hecho (0.2.9):** volumen Windows, páginas de Configuración, batería/disco/RAM/IP, modo oscuro/claro; ordenar ventanas; recorte de pantalla; buscar archivos por tipo y abrir la carpeta; colisiones de comandos y "callate"; versión visible en Capri.

### P3 — Sentir la PC y juegos

- Notar lo que conectás: teléfono, control, audífonos, cargador (`f167fd6`); CPU/batería/red (`2024660`).
- Detección por launcher, apodos de juegos ("cs" = CS2), usar el juego ya abierto.
- Mandos para hablar sin teclado.
- Nuevo "Modo juego" real: Capri comenta lo que pasa en la partida (distinto de No molestar). Nunca controlar el personaje ni inyectar input/leer memoria en juegos (riesgo de baneo).
- **Pantalla (idea de la comunidad):** mejorar el contexto de pantalla que ya existe para que entienda mejor lo que ve ("¿qué opinás de esto?" sobre un dibujo o modelo).
- **Grabar clips sin NVIDIA (sin fecha):** que Capri grabe los últimos segundos en cualquier GPU, o usar la grabación de Windows (Win+Alt+R) como alternativa a ShadowPlay.

### Integraciones (después de juegos, idea de la comunidad)

- Leer los últimos 10–20 mensajes de WhatsApp/Discord solo desde las notificaciones de Windows.
- Escribir o llamar por WhatsApp por voz, siempre confirmando antes de enviar y preguntando cuál contacto si hay nombres repetidos; desactivado mientras se juega online.

### P4 — Cerebro y voz

- Fallback a modelos cloud gratis de Ollama (`3e6f529`).
- Voz local gratis para todos (ex Fase 7), varias voces de referencia.
- Retomar respuesta tras interrupción; decir "Capri" de nuevo mientras habla sin cortar/resetear la entrada de voz.
- **Idiomas:** es|en ya se resuelve (Auto = español si Windows está en español, inglés si no) con selector en Ajustes › Comportamiento; el prompt, Whisper y el clima/fechas lo siguen. Pendiente: traducir la interfaz y los comandos directos (hoy en español), y voces Kokoro/OmniVoice por idioma. La bandeja aún tiene textos fr/pt/ru.
- **Voz con GPU AMD/Intel (idea de la comunidad):** probar DirectML (ONNX Runtime o torch-directml) empezando por Kokoro en ONNX; OmniVoice depende de CUDA y queda solo NVIDIA. ROCm en Windows todavía no es confiable. Necesita un tester con AMD. Mientras tanto, AMD usa Kokoro por CPU (el perfil automático lo recomienda).

### P5 — Personalidad y diversión

- Tirarla y que rebote/se cuelgue de las ventanas (upstream 0.5.0). **Seguirte entre monitores — arrastrar (hecho en 0.4.2):** mover el overlay al monitor bajo el cursor al arrastrar; tirar/rebotar sigue pendiente.
- Vínculo que crece con el tiempo y humor que sigue en el chat (enojada si la tirás).
- Recostarse en el borde de vez en cuando, selector de estilo de ventanas, abrir Roblox por nombre.
- **Animaciones (idea de la comunidad):** animación de música (sentada en la burbuja con audífonos); animaciones de estados de ánimo; reaccionar si la tirás muy seguido; respuesta especial al hacer clic en su cara. Sentarse en las ventanas ya existe. **En pausa hasta conseguir animador/a.**
- **Modo zoom/acercamiento (idea de la comunidad):** no es solo agrandar a Capri: una animación nueva donde se acerca a la pantalla y molesta un poco, a modo de juego. **En pausa hasta conseguir animador/a.**
- **Modo música:** escuchar el audio del sistema, detectar BPM y moverse al ritmo (solo escucha, sin tocar juegos).

### Ideas de la comunidad (sin fecha, no agendadas)

- **Búsquedas rápidas en Google y Spotify (hecho en 0.3.1):** abrir búsquedas por voz («buscame X en Google» / «buscame X en Spotify»); más adelante, búsqueda web corta opcional para preguntas del día cuando el cerebro lo soporte (sin convertir a Capri en un buscador de reportes largos).

## Descartado

- Celos que cierran páginas de otras IAs: cierra pestañas del usuario.

## Ideas e inspiraciones (revisado 2026-11-10)

- **Upstream mochiiwuff** (referencia / PolyForm Noncommercial: portar solo lo permitido, ver licencia abajo): mirar la pantalla cuando se le pide (`e09878d`); sentir la PC: CPU, batería, red, USB, juegos (`2024660`); notar lo que conectás: teléfono, control, audífonos, cargador (`f167fd6`); enojarse después de que la tiran o celos de otra IA (`f7685d2`); buscar archivos y abrir la carpeta (`3cd5377`, `7d6cc1b`); chat con modelos cloud gratis de Ollama (`3e6f529`); abrir juegos de Roblox por nombre (`135d6b8`); dos pedidos en una frase (`d6c8070`).
- **dark-anishi/capri-desktop-noir** (referencia): volumen de música sincronizado aparte del sistema (`b959290`); recuperar input del mouse y limpiar overlay de forma segura (`8e6a699`).
- **lachydotmcg** (PolyForm Noncommercial: solo ideas, nada de código): no repetirse en el chat de voz; apodos de juegos ("cs" = Counter-Strike 2); usar el juego ya abierto en vez de abrir otra copia; que el wake word no interfiera con audífonos Bluetooth; dejar YouTube sonando; tamaño configurable; GitHub Pages, aviso SmartScreen, copiar detalles de error, actualizaciones con un clic.
- **Capri 1.0.3** (referencia; solo ideas, nada de código): velocidad de respuesta (TTS por frase, tiempos en el log), acciones de PC y ventanas, modo música al ritmo, y límites claros en juegos (comentar, no controlar).
- Los hooks locales de Cursor y el plugin/eventos de OpenCode no necesitan API: avisan a Capri por el WebSocket local.

> **Licencia del upstream:** desde 0.4.4 mochiiwuff/capri-desktop está bajo **PolyForm Noncommercial 1.0.0**. Portar solo lo permitido, con el comentario de atribución en el código y la fila correspondiente en [`THIRD_PARTY.md`](THIRD_PARTY.md).
