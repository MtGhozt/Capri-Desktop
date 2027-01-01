# Changelog

## [0.6.0] - 2027-01-01

### Comportamiento

- **Reglas por app:** en Ajustes › Comportamiento podés mostrar, ocultar o dormir según la app activa, siempre o solo maximizada, y por monitor. Una regla de mostrar le gana al modo juego.
- **Coincidencia de apps:** las reglas ya no pierden el .exe ni coinciden con otro nombre.

### Chat lateral

- **Rediseño:** translúcido, sin esquinas cortadas, nuevo ícono de enviar y sin el botón + que no hacía nada.

### Actualizaciones

- **Vista de actualizaciones:** notas del release antes de instalar, estado visible, barra de progreso; Capri se vuelve a abrir sola y limpia los archivos temporales.

### Memoria y recordatorios

- **Memoria por voz o chat:** decile «acordate de…», «olvidate de…» o «¿qué recordás de mí?».
- **Recordatorios:** botón de 10 min más.

### Salud y voz

- **Pausas de salud:** después de unas 2 horas sin descanso, Capri te sugiere levantarte y tomar agua (nunca mientras jugás). Se pueden apagar en Ajustes › Comportamiento.
- **Risa en inglés:** ya no se deletrea.

### Limpieza

- **Código muerto:** se quitaron textos y funciones que ya no se usaban.

## [0.5.2] - 2026-12-27

### Idioma

- **Localización al inglés completa:** interfaz, bandeja del sistema, actualizador, apps, estado de voz y errores visibles para el usuario, incluida la resolución automática (`auto`) del idioma del sistema.
- **Notas de agente al cambiar de idioma:** se refrescan las notas en caché al cambiar el idioma.

### Limpieza y documentación

- **Código muerto eliminado:** se quitaron restos de idiomas eliminados y el panel heredado inalcanzable de cerebro en Ajustes.
- **Documentación:** se actualizó `docs/roadmap.md`.

## [0.5.1] - 2026-12-22

### Voz

- **Voz clonada sin distorsión:** en modo clon ya no se le pasa el idioma a OmniVoice, como en 0.4.3; se corrigen los tartamudeos y la voz deformada.
- **Ajustes al día:** «Cargando voz…» se actualiza solo en cuanto OmniVoice queda lista (o pasa a respaldo/error).
- **Compartir logs:** si todavía no existe `voice.log`, se crea vacío antes de abrir la carpeta.

### Ventana y pantalla

- **Click-through:** se mantiene al volver de un juego en pantalla completa (Alt-Tab) y mientras Capri se pliega.
- **Barra de tareas:** los widgets, incluida la etiqueta `CAPRI // DORMANT`, ya no se superponen con la barra de tareas; el arranque restaura bien el estado guardado.
- **Panel anclado:** el panel (aviso de `SALIR` y notificaciones) aparece junto al estado dormido o al chip, no donde Capri estaba antes de dormirse.

### Estabilidad y mantenimiento

- **Guardas:** envíos al overlay, recursos de arranque y temporizadores de la interfaz ahora toleran ventanas ya cerradas o recursos faltantes.
- **Interno:** tests de comportamiento nuevos (arranque, overlay, ajustes, websocket de voz), pruebas Python unificadas en una sola puerta, limpieza de código muerto y docs de agentes deduplicadas.

## 0.5.0 — 2026-12-18

### Idioma

- **Instalador asistido bilingüe:** el setup de Windows abre un asistente (no one-click) en español o inglés según el idioma del sistema.
- **Español o inglés de punta a punta:** en Ajustes › Comportamiento elegís Automático (locale de Windows), Español o English; menús, burbuja, chat al lado, avisos y estados del message box siguen el idioma resuelto.
- **Capri en carácter:** pools de líneas en español e inglés; el prompt del modelo, clima y fechas usan el mismo idioma.
- **Voz:** órdenes directas en inglés (mismas acciones que en español); Whisper y TTS respetan `es`/`en` (Kokoro voz en-us / OmniVoice en inglés cuando corresponde).
- **Novedades:** «¿Qué hay de nuevo?» y la burbuja de actualización leen las notas de la release en tu idioma (versiones anteriores siguen en español).
- **Docs:** README (bloque en inglés), esta entrada y entradas clave de [`docs/SOPORTE.md`](docs/SOPORTE.md) en inglés.

## 0.4.3 — 2026-12-08

### Voz

- **Espacio en disco antes de clonar:** antes de bajar OmniVoice, Capri revisa espacio libre y te dice cuánto hace falta; no reintenta en cada mensaje.
- **OmniVoice en Windows sin triton:** kernels de hub desactivados y reintento si hace falta; carga sin depender de triton.
- **Cache de Hugging Face:** Capri guarda su cache HF en su propia carpeta y reutiliza un modelo que ya tengas en tu cache de HF en vez de bajarlo otra vez.
- **Micrófono a tasa nativa:** abre el micro a la frecuencia nativa del dispositivo por WASAPI y, si falla, prueba el micrófono por defecto una vez.

## 0.4.2 — 2026-12-07

### Chat al lado

- **Ventana aparte:** Capri en el borde superior; reutiliza la misma ventana de chat y el **mismo turno** que la burbuja (un solo cerebro, sin segundo pipeline).
- **Código:** bloques con cercas ``` y botón **Copiar** (sin resaltado de sintaxis).
- **Abrir el chat:** menú rápido, bandeja del sistema y por voz («abrí el chat», «abrime el chat», etc.).
- **Voz:** desde el side chat te dice una línea corta; no lee bloques de código en voz alta (ya no se pierde por un `stop_speak` con id 0 al empezar el turno).
- **Respuesta en ventana:** el modelo entrega la tarea completa en el chat; la personalidad queda en como mucho una línea.
- **Entre monitores:** podés arrastrar a Capri de un monitor a otro; el overlay sigue al cursor al cruzar pantallas.

### Voz

- **OmniVoice corrupto por null bytes:** si la GPU falla con «source code string cannot contain null bytes», Capri registra en `voice.log` el archivo `.py` que rompió la carga.
- **Cache HF:** ante ese error, purga solo los árboles OmniVoice del cache de Hugging Face de Capri como mucho una vez cada 24 h y reintenta.
- **Reinstalar voz:** antes de pip, escanea `.py` con bytes nulos en el cache HF y en el venv; repara o reinstala lo mapeado; si no puede mapear paquetes, indica borrar `.venv` y volver a instalar.
- **Menos ruido en el log:** se silencia el aviso de pydub/ffmpeg ausente (Capri usa WAV por soundfile, no hace falta ffmpeg).

### Documentación

- **README y roadmap:** alineados con 0.4.2 (chat al lado ya no como «en progreso» donde corresponde; notas de versión actualizadas).

### Comunidad

- **Crédito:** arte conceptual e idea del chat al lado — **panconmayonesa** (`docs/media/capri-chat.png`).

## 0.4.1

### Voz

- **Descargas HTTPS detrás de antivirus/proxy:** el sidecar usa el almacén de certificados de Windows (`truststore`; se instala solo si faltaba en el venv viejo). Si Kokoro no puede bajar, sale de «descargando», muestra un aviso claro y **Reintentar** en Ajustes › Voz.
- **OmniVoice en Windows:** ya no depende de triton (`TORCHDYNAMO_DISABLE`); si la GPU falla igual, cae a Kokoro como antes.
- **Menos RAM en reposo:** torch/transformers solo al cargar OmniVoice de verdad; con Kokoro como motor no se importa torch; Kokoro queda lazy si OmniVoice es el activo; Whisper carga ~5 s después de listo (idle-unload 10 min sin cambio).
- **Docs:** README y SOPORTE alineados con Capri 0.4.0 (y la nota de antivirus/proxy para la voz).

## 0.4.0

### Actualizar con un clic (Bloque 1)

- **Actualizar ahora:** Ajustes › Acerca de baja el instalador de la release de GitHub, verifica su SHA-256 (`SHA256SUMS.txt`, solo hosts de GitHub) y lo lanza al cerrar Capri. Si el hash no coincide, no se ejecuta.

### Acciones rápidas sin modelo (Bloque 2)

- **PC lenta, internet, inicio:** «mi PC anda lenta», «no me anda el internet», «qué se abre al iniciar» se contestan local con datos reales de Windows.
- **Ventana perdida, brillo y ajustes:** «traé la ventana perdida», «subí el brillo», «abrí bluetooth».
- **Liberar espacio y actualizar apps (`winget`):** siempre preguntan antes de tocar nada.

### Robustez (Bloque 3)

- **Overlay:** se recupera de un click-through trabado al arrancar y Ajustes no se destruye con campos sin guardar (voz propia, atajo, claves).

### Sentir la PC, habilidades y reposo (Bloque 4)

- **Sentir la PC:** cada ~20 s mira, sin modelo y sin salir de tu PC, si conectaste o sacaste auriculares/mando/celu, el cargador, CPU sostenida >90 % (2 lecturas) o batería <15 %. Dice una línea corta, con pausa por categoría (10 min dispositivos y cargador, 30 min CPU y batería). En pausa durante juegos / No molestar, DORMANT o mientras habla. Activada por defecto.
- **Interruptores por habilidad:** Ajustes › Comportamiento: Música, Recordatorios, Acciones de PC, Búsquedas rápidas, Mirar la pantalla y Sentir la PC (`config.skills`, todo SÍ por defecto). Apagada, no corre su matcher ni su watcher y sus instrucciones salen del prompt del modelo (más chico y rápido).
- **Whisper se duerme:** tras 10 min (`sttIdleUnloadMin`) sin transcribir se descarga, aunque el micro esté abierto (salvo que Whisper sea el único wake word); se recarga solo al próximo uso y ambos eventos quedan en `voice.log`.
- **Modelo local en reposo:** el modelo de LM Studio que cargó Capri se descarga tras 30 min sin uso (`llm.idleUnloadMin`, 0 = nunca) y se vuelve a cargar con el próximo mensaje. Nunca toca uno que ya tenías cargado.
- **Ajustes:** `Ctrl+F` filtra filas y secciones de todas las pestañas (Esc borra) y Oído y voz tiene «Probar micrófono»: graba ~3 s y muestra lo que Whisper oyó.
- **«¿Qué sabés hacer?»:** suma diagnóstico/limpieza y Sentir la PC, y omite las habilidades apagadas.
- **Tests:** pc-sense (cooldown y pausas), habilidades (matchers y prompt), temporizadores de reposo, búsqueda en Ajustes, probar micrófono y notas 0.4.0.
## 0.3.1

### Memoria

- **Ajustes libera RAM:** si cerrás Ajustes y no lo volvés a abrir en 1 minuto, se destruye la ventana (el renderer) para liberar memoria; la próxima vez se abre igual que la primera. Si hay cambios sin guardar (voz propia / atajo a medias), no se destruye.

### Calendario sin login

- **Agregar a Google Calendar:** cada recordatorio con fecha y hora tiene un botón en Ajustes › Recordatorios que abre Google Calendar con el evento ya completado (título, hora y detalle). Los timers de cuenta regresiva no lo muestran.
- **Por chat o voz:** después de crear un recordatorio con fecha, «agregalo a mi calendario» / «ponelo en Google Calendar» (o nombrándolo: «agregá la reunión a mi calendario») abre el evento del más reciente o del que coincida. Si no hay uno con fecha y hora, te lo digo.
- **Sin login ni API:** es el enlace público de "crear evento" con los datos en la URL; no hay OAuth, tokens ni llamadas de red. Las burbujas y avisos de voz de Capri no cambian.
- **Tests:** enlace (acentos/`&`, UTC desde la zona de Costa Rica, fin 15 min por defecto) y el comando.

### Ayuda y búsquedas rápidas

- **«¿Qué sabés hacer?»:** «qué sabés hacer», «qué podés hacer», «ayuda» y «en qué me ayudás» se contestan local, sin modelo, con 4–6 líneas cortas (recordatorios + Google Calendar, música, acciones de PC, búsquedas y modo juego). La lista se arma desde los comandos que existen: si uno desaparece, su línea también.
- **Búsquedas rápidas por voz:** «buscame X en Google» / «buscá X en Google» abre `google.com/search?q=X`; «buscame X en Spotify» abre la búsqueda en la app (`spotify:search:X`) y, si no está instalada, `open.spotify.com/search/X`. Solo abre la página, sin leer resultados. Sin X, pregunta qué querés buscar.
- **Tests:** frases de ayuda y parseo de búsquedas (Google/Spotify, sin palabras, sin falsos positivos).

## 0.3.0 (etiqueta `v0.3.0`)

### Velocidad y hardware

- **Perfil automático según tu PC:** al arrancar y en Ajustes › Comportamiento recomienda OmniVoice CUDA vs Kokoro, tamaño de Whisper y animaciones ligeras según GPU/VRAM. No cambia nada sola: Aplicar / Ahora no.
- **Primera frase sin hold:** el primer `speak` del turno sale al cerrar oración o al primer coma ~25 chars; el resto sigue empaquetando. TTS por frase con prefetch.
- **OmniVoice nunca cae a CPU por falta de VRAM:** si no hay GPU/VRAM suficiente, pasa directo a Kokoro sin trabar la PC.
- **Instalación de voz:** timeout de descarga colgada (60 s sin bytes) con mensaje + Reintentar, y progreso real por archivo (nombre + %).
- **Ajustes:** indicador «Cargando…» hasta que llega getMenu.

### En juegos: No molestar / Comentar

- **Ajustes › Comportamiento › En juegos:** «No molestar» (default) o «Comentar de vez en cuando».
- **Comentar:** Capri sigue sin tomar foco ni el mouse (mismas barreras de quiet); puede decir una línea de voz como máximo cada ~8 min. Sin burbuja. Comentarios según contexto de ventana solo si «Enviar mi pantalla…» ya está activo.
- **Visible sobre juegos** en ventana y sin bordes (fullscreen/borderless), encima sin capturar clics.
- **Denylist:** Zoom, Teams, Slack, Notion, Figma, VLC, Office, Discord, Spotify y otras apps normales no cuentan como juego.
- **Desbloqueo inmediato** al salir con Alt+Tab (focus-lost): clicks/chat vuelven al toque; la gracia de VRAM sigue su curso.
- **Aviso una vez** al elegir Comentar (anti-cheat / overlays). Capri nunca controla el juego.
- **No molestar manual** sigue ganando sobre ambos modos.

### Música

- **YouTube Music** como tercer reproductor en Ajustes › Música: sin login ni API (abre/controla la app o la web).
- **Spotify** confirma que la canción arrancó (~2.5 s); si no, «No arrancó en Spotify, ¿lo abro?».
- **«Poné música»** / «poné una canción» sin título reanuda o arranca el player elegido.

### Voz y pantalla

- **Guardia de recorte:** «mirá mi pantalla» ya no abre el recorte de Windows por error.
- **Filtro de alucinaciones de Whisper:** frases fantasma del mic («¡Suscríbete!», «gracias por ver», outros de YouTube) no abren un turno; «gracias» real no se bloquea.

### Arquitectura interna

- **Refactor modular:** `main.js`, `menu.js`, `fx.js`, `app.js` y `voice/server.py` partidos en módulos más chicos.
- **`docs/ARCHITECTURE.md`:** mapa del main, turn flow y módulos de renderer/voz.
- **Tests:** grafo de módulos, efectos/imports de fx y límites de tamaño de archivos.

## 0.2.12 (etiqueta `v0.2.12`)

### Detección de juegos y No molestar

- **Discord, Spotify y apps normales** ya no cuentan como juego (solo fullscreen/borderless real, con denylist).
- **No molestar** siempre obedece el toggle manual (bandeja, atajo, voz, burbuja) aunque haya un juego detectado.

### Ajustes y música

- **Ajustes › Oído** abre sin trabarse (escaneo de agentes y dispositivos en diferido).
- **«Poné música» / «poné una canción»** sin título reanuda o arranca el player elegido; no busca esas palabras.

## 0.2.11 (etiqueta `v0.2.11`)

### Juegos y overlay

- **En juegos Capri no aparece ni captura el mouse:** también en Minecraft; el overlay deja de interferir mientras No molestar está activo.
- **Ajustes:** se quitó el interruptor inerte «Dron en No molestar» (entrar a un juego ya no muestra el dron); la clave `gaming.drone` se sigue leyendo en configs viejas.

### Privacidad y Ajustes

- **Ciudad:** el campo ya no muestra un ejemplo con una ubicación real.
- **Acceso directo:** interruptor en Ajustes para crear el acceso directo en el escritorio.

### Arreglos internos

- Modelo local más estable y confirmación de Salir corregida.

## 0.2.9 (publicada, etiqueta `v0.2.9`)

### PC (P2 parte 1)

- **Acciones de PC por etiquetas del chat** (mismo mecanismo que `[remind:…]`): `[volume:0–100|up|down|mute|unmute]`, `[settings:<página>]` (`ms-settings:` allowlist: bluetooth, sound, display, wifi, network, notifications, apps, update), `[theme:dark|light]` (AppsUseLightTheme / SystemUsesLightTheme).
- **Datos de la PC al modelo:** batería, disco libre por unidad, RAM e IP local se inyectan en `turnExtras` / `contextSnippet` (como el clima) cuando la pregunta lo pide, para que Capri responda en carácter.
- Solo allowlist; PowerShell/Windows async con timeout; fallos → línea amable, sin crash. Windows only.

## 0.2.8 (publicada, etiqueta `v0.2.8`)

### Clima y feriados

- **Clima y feriados junto a la hora local:** en Ajustes › Comportamiento, al lado de «País / zona horaria», podés poner una ciudad/país opcional. Capri consulta Open-Meteo (geocoding + forecast) y Nager.Date (feriados), sin API key, con caché corta y fallo silencioso si no hay red. Esos datos van al contexto temporal del modelo (`temporalExtras`) para que responda en carácter; si el LLM falla o está offline, cae al texto directo sin mostrar `chat:error`. Si la ciudad no existe, Ajustes muestra «No encontré esa ciudad»; si resuelve, el nombre canónico (p. ej. Madrid, España).
- **Textos de clima en español:** «probabilidad» (no «chance»).

### Recordatorios

- **Aviso anticipado de eventos:** «mañana a las 8 tengo un evento» puede crear el recordatorio 1–2 h antes (por defecto 1 h; «avisame 2 horas antes» → 2 h) vía `[remind:ISO|texto|minutos]`. Listas/movimientos muestran «evento · aviso» cuando difieren; al mover/editar se mueve `eventAt` y se recalcula `at` con el `noticeMin`.
- **Editar / mover / borrar:** por voz o chat y en Ajustes › Recordatorios. El editor edita la hora del evento (mantiene el aviso); `datetime-local` usa `cfg.timeZone`. Ajustes abiertos se refrescan al agregar/mover/borrar.
- **Formato 12h / 24h:** `cfg.timeFormat` (por defecto 24h) en Ajustes › Comportamiento; aplica a `formatWhen` / textos hablados de recordatorios. El input nativo sigue en 24h.

### Menú y Ajustes

- **«Iniciar con Windows»** vuelve a Comportamiento y lee el estado real del login item del SO.
- Pestañas renombradas: **Memoria y personalidad**, **Oído y voz**; **Recordatorios** tiene su propia entrada en la barra.
- **Atajos:** chips alineados en una grilla (etiqueta · combo · CAMBIAR).
- Overlay **Proveedor:** solo cerebros activos en orden de prioridad, con ↑/↓ y «Más proveedores…» → Cerebro.
- **Menos lag al clic:** `hasNvidiaGpu` se cachea por sesión; detección de agentes sirve caché y refresca en background; `rebuildTray` va debounced (~300 ms); el menú actualiza en optimista y reconcilia con `getMenu`.
- **Guardar clip:** con NVIDIA sigue ShadowPlay (Alt+F10 / atajo config). Sin NVIDIA dispara **Win+Alt+G** (Xbox Game Bar, «record last 30 s»; hace falta grabación en segundo plano en Windows).

### Pantalla

- **«Mirá mi pantalla» mira el monitor correcto:** usa el monitor de la ventana adelante, después el del mouse y por último el de Capri.
- **Primer frame negro:** reintento hasta tres veces; un frame quieto ya no se descarta.
- **La foto ya no queda en disco:** solo en memoria salvo `voice.debugSave`.

### Voz

- **Instalación sin falsos «Listo»:** `setup.ps1` corta en error de pip; verifica imports de OmniVoice; fallback a Kokoro con aviso claro.
- **TTS más estable:** `%` → «por ciento», `°C` → «grados»; quita «» y paréntesis; OmniVoice fija `torch.manual_seed` y parte frases largas (~80) en comas/punto y coma.

## 0.2.7 (etiqueta `v0.2.7`)

### Cerebro y proveedores

- **Gemini vuelve a `gemini-flash-lite-latest`:** la 0.2.5 cambió sin querer el modelo por defecto a `gemini-flash-latest`, que puede resolver a uno de pago/limitado y hace fallar las claves gratis. Se restaura el id liviano y, al abrir, un `config.json` que guardó el valor equivocado se corrige solo; un modelo elegido a mano se deja intacto.
- **Los modelos ya saben qué los hace funcionar:** el prompt del sistema incluye el proveedor activo y su modelo real (LM Studio/Ollama usan el nombre local; los agentes CLI, su etiqueta). Si le preguntás qué IA es, responde eso y sigue siendo Capri; no inventa ser otra empresa.

### Recordatorios

- **Aviso hablado (ya desde la 0.2.6):** cuando vence un recordatorio o timer, además de la burbuja lo dice la voz existente, sin pedirle nada al modelo. Respeta **No molestar** y la voz apagada (nunca la enciende sola), no duplica el aviso y no pisa una respuesta abierta. La 0.2.7 no agrega la función: endurece los fallos.
- **Si el TTS falla, la burbuja igual aparece:** el aviso visual y el procesamiento de recordatorios no dependen del audio. Varios recordatorios vencidos al abrir siguen agrupándose en un solo aviso.

### Voz

- **GPU compatible vuelve a clonar voz:** el chequeo de arquitectura CUDA comparaba `sm_89` (RTX 4060) contra una lista exacta y rechazaba placas que sí pueden correr OmniVoice. Ahora acepta la compatibilidad binaria dentro de la misma versión mayor; una GPU realmente incompatible sigue cayendo a Kokoro.
- **El aviso de fallback dice el motivo real:** distingue Torch/arquitectura, VRAM/OOM y otros errores de carga, en vez de culpar siempre a la GPU.
- **Tu voz personalizada, en 2 pasos:** elegís el .wav (5–15 s), escribís en el panel qué dice palabra por palabra (o cargás un .txt) y «Guardar voz» se activa recién con audio y texto.

## 0.2.6 (etiqueta `v0.2.6`)

### Chat y hora

- **Hora local de tu país:** deja de asumir Costa Rica; usa la zona del sistema o la que elijas en Ajustes, y el modelo recibe esa hora y fecha.

### Recordatorios

- **Timers y recordatorios persistentes:** por voz o chat ("timer 10 minutos", "recordame en 2 horas", fechas con `[remind:…]`), guardados en `reminders.json` y sobreviven a cerrar Capri.
- Avisan con burbuja y voz; **No molestar** los muestra en silencio. Al arrancar, los vencidos mientras estaba cerrada se cuentan una sola vez y se agrupan en un único aviso; la burbuja queda el tiempo suficiente para leerlo.

### Voz

- **Primera descarga explicada:** la primera vez que baja la voz lo dice claro, y el texto de la respuesta aparece aunque el audio todavía tarde.

## 0.2.5 (etiqueta `v0.2.5`)

### Chat

- **Varios comandos en una frase:** "minimiza todo y ve a dormir" se separa en partes y se ejecuta en orden (dormir siempre al final). La misma escalera de comandos directos se comparte con `chat:send`, y la cadena se corta si una parte pide confirmación.
- **Etiquetas de acción sin argumentos** (`[sleep]`, `[minimize]`, `[lock]`, `[mic:on]`, `[music:next]`, …) dentro del mecanismo oculto existente, con la lista cerrada en el prompt para que las paráfrasis lleguen a la misma acción.
- **Contexto más honesto:** una frase suelta después de 10 minutos de silencio no arrastra la charla vieja; los comentarios espontáneos no entran al historial (solo pueden responder a un seguimiento) y el prompt pide no inventar contexto en mensajes ambiguos.
- **Regresión conocida, corregida en 0.2.7:** el modelo por defecto de Gemini quedó en `gemini-flash-latest`.

### Voz y música

- **GPU débil:** si OmniVoice falla por falta de GPU, avisa una vez y sigue con Kokoro el resto de la sesión (sin reintentar en cada respuesta ni repetir el aviso).
- **Spotify:** entiende más frases (incluido voseo y "poné reproducir …"), refresca el token vencido y reintenta una vez tras un 401; sin dispositivo activo, abre Spotify, espera y reintenta. Un tema abierto en la app se informa como abierto, no como reproducido.

### Agentes

- **CLIs fuera del PATH:** Claude Code se encuentra en su carpeta de instalación nativa y los CLIs de npm en `%APPDATA%\npm`; la tarjeta explica "Lo encontré fuera del PATH; funciona igual" y cada detección lo registra en `voice.log`.

## 0.2.4

> [!TIP]
> **¿Venís de 0.2.3?** Al abrir esta versión, Capri muestra una burbuja **NUEVO** con las novedades; **«¿qué hay de nuevo?»** la repite cuando quieras. Si venís de una versión anterior sin `lastSeenVersion`, también aparece una vez (basta con que exista `config.json`).
>
> Para Discord: copiá el reporte con **Ajustes → Acerca de → Diagnóstico → Copiar reporte** y, si te lo piden, **Abrir log** y adjuntá `voice.log`.

### Cerebro y proveedores

- **Groq** vuelve a la lista en **Gratis con límite** y **Mistral** en **De pago**; se habían ocultado al reordenar las tarjetas.
- **Abrir la página de la clave** desde Cerebro vuelve a funcionar para **Groq, Mistral, DeepSeek y OpenRouter**: sus hosts ya están en la allowlist de enlaces externos (solo abre en el navegador del sistema y solo hosts conocidos).
- **Detección de agentes:** Cursor Agent se reconoce también con el binario `agent`, su instalación en Windows usa `irm 'https://cursor.com/install?win32=true' | iex` y OpenCode se instala con `npm install -g opencode-ai`. La comprobación de versión tiene 15 s y cada detección escribe `agent detect <id> bin=… path=… version=ok|timeout|error|none` en `voice.log`, así un CLI lento ya no queda como «No instalado» sin explicación.

### Voz

- **Whisper en CPU:** el primer arranque puede tardar ~170–180 s (más con disco frío). El límite de carga pasa de 60 s a **240 s**; antes se vencía a mitad de carga y parecía que la voz no arrancaba.
- **Un solo warmup:** si Whisper ya se está cargando, un segundo pedido (config, PTT, saludo) no inicia otra carga ni queda esperando minutos. Es un intento hasta que esté listo o falle una vez, con el motivo en `voice.log` y en Ajustes.
- **PC sin GPU:** el aviso de «la primera carga puede tardar ~3 minutos» sigue en Ajustes y en `docs/SOPORTE.md`; ahora el timeout real acompaña ese tiempo.

### UI y comportamiento

- **Atajos editables:** los atajos globales, el toggle del chat, la tecla de hablar y las teclas de música se capturan desde el menú. Rechaza un combo ya usado por otro atajo, un clip, cerrar el menú o la salida de emergencia; si Windows no lo acepta, restaura el anterior. El atajo de la bandeja sigue `config.json`.
- **Namida — qué está sonando:** lee la sesión multimedia de Windows (SMTC) y, si no hay, el título de la ventana; Spotify queda como fallback. Si no encuentra nada: «No sé qué está sonando en Namida.»
- **Mis apps:** abre **carpetas y archivos** (solo un `.exe` real se ejecuta; el resto va por el shell), agrega Descargas, Documentos y Escritorio cuando existen, y cerrar una carpeta es un no-op amable en vez de tocar el Explorador.
- **Tu nombre:** en el primer arranque te pregunta «¿Cómo querés que te llame?» (con **Saltar**), queda en Ajustes › Comportamiento y también con **«llamame Mati»** / «decime Mati». El nombre solo se manda al modelo cuando existe.
- **Copiar en comandos de agentes:** el botón **Copiar** de los comandos de instalación dice **Copiado** y vuelve a **Copiar** a los 1,6 s; igual en las ayudas **COPIAR → COPIADO → COPIAR**.
- **Caricias:** suenan con un **ronroneo** suave (respeta silencio / BLIPS); **3 caricias seguidas** en 1,2 s y se fastidia con una línea propia. Las caricias se pueden apagar en Comportamiento.
- **Extras (primera vez):** después del nombre/saludo, una pantalla opcional para activar **Ver mi pantalla** y crear un **acceso directo en el Escritorio**.
- **Qué hay de nuevo:** burbuja **NUEVO** solo después de actualizar (nunca en instalación nueva) y **«¿qué hay de nuevo?»** a pedido. Cubre el upgrade desde 0.2.3 y desde versiones sin `lastSeenVersion`.

### Soporte y diagnóstico

- **Ajustes › Acerca de › Diagnóstico:** revisa Python 3.11, VC++ x64, el sidecar de voz y los agentes detectados; **Copiar reporte** genera texto sin rutas de usuario ni claves.
- **Abrir log** en Acerca de y en el menú; **Copiar error** en las burbujas de error, siempre redactado. Menos pasos para reportar en Discord **#bugs**.
- **`docs/SOPORTE.md`:** guía de síntoma → causa → arreglo (Python `0x80070660` / `1632` con Microsoft Store o NuGet, VC++/DLL, `CERTIFICATE_VERIFY_FAILED`, Claude Code, PC sin GPU, LM Studio, dónde están los logs).
- **Redacción de secretos:** `redactSecrets` limpia claves y tokens (`sk-`, `AIza`, `xai-`, hex/base64 largos, `Bearer …`) en el reporte, en **Copiar error**, en la burbuja y en **cada línea de `voice.log`**. El helper del renderer se llama `redact-keys.js` porque `.gitignore` confundía `redact-secrets.js` con un archivo de claves y no lo empaquetaba.
- **`voice.log` sin spam:** la línea `click-through on/off` se escribe solo cuando el estado cambia; antes cada clic o hover llenaba el log.

### Correcciones

- Agentes marcados «No instalado» con el CLI presente (Cursor `agent`, OpenCode).
- Enlaces de claves bloqueados en Cerebro (Groq, Mistral, DeepSeek, OpenRouter).
- Whisper: timeout de 60 s y warmups duplicados en PCs sin GPU.
- Los botones de copiar quedaban en «Copiado» para siempre.
- `voice.log` se llenaba de líneas `click-through` al hacer clic.
- El helper que redacta claves en la burbuja no llegaba al instalador.

## 0.2.3

> [!IMPORTANT]
> **Usuarios de Antigravity:** esta versión corrige un bug crítico en la instalación de hooks. Si ya instalaste los hooks antes, desinstalalos y volvé a instalarlos desde Ajustes › Agentes, o ejecutá Capri una vez (se repara solo al arrancar).

- Ayudas "?" actualizadas a la versión actual.
- **Hooks Antigravity (crítico):** el comando instalado en `hooks.json` ya no lleva comillas internas alrededor de la ruta. Antigravity no pasa el comando por shell, por lo que las comillas llegaban a node literalmente y causaban `MODULE_NOT_FOUND`; como era `PreToolUse`, cancelaba *todas* las llamadas a herramientas. Se corrige en la instalación nueva y se repara la entrada vieja al arrancar Capri.
- **Hooks Antigravity — solo eventos de notificación:** Capri ya no instala `PreToolUse` ni `PreInvocation` en Antigravity. Solo instala `SessionStart`, `PostToolUse`, `PostInvocation` y `Stop` (todos asíncronos), así Capri nunca puede bloquear las herramientas del agente.
- **Hooks Antigravity — ruta con espacios:** si el directorio de instalación tiene espacios en el nombre de usuario, Capri intenta obtener la ruta corta 8.3 de Windows. Si no es posible, muestra un mensaje claro en vez de instalar un hook roto.
- **Chat toggle (Ctrl+Alt+T):** ya no requiere dos pulsaciones cuando el chat se abre solo (wake word, evento de agente, saludo, auto-look). La burbuja reporta su visibilidad real al proceso principal; el toggle siempre da vuelta lo que se ve en pantalla. Se registra `chat toggle visible=<antes>-><después> source=<origen>` en el log de voz.
- Oído: la escucha después de «Hey Capri» ya no corta en la primera pausa para pensar. El silencio que cierra la orden pasa de 0,7 s a 1,4 s por defecto, y a 1,0 s si apenas empezaste a hablar (arranque falso); el `listen end` del log ahora muestra el corte elegido en `end_ms=`.
- Ajustes › Oído: nueva «Pausa antes de cortar» con Corta (0,8 s) / Normal (1,4 s) / Larga (2,2 s). Queda en `config.json` como `voice.pauseBeforeCut`; los configs viejos usan Normal.
- Chat: la línea OÍDO de CAPRI.SYS // MENSAJE muestra la transcripción completa, en varias líneas y con scroll; antes el recuadro la recortaba al llegar a 4 líneas.
- El tope de la escucha pasa a 30 s (antes 15 s) y el tiempo de espera de 10 s ahora solo corta si no llegaste a hablar: una orden larga no pierde el final y la escucha nunca queda colgada.

## 0.2.2

- Voz: si falta Microsoft Visual C++ Redistributable (x64), Capri lo dice una vez en el chat y en Ajustes › Oído, con botón para bajar `vc_redist.x64.exe`; el instalador de voz también avisa antes y después.
- Wake word: un error de DLL (`onnxruntime_pybind11_state`) ya no se reintenta 3 veces; una línea `native runtime missing: <módulo>` y sigue con Whisper.
- STT: si `ctranslate2.dll` no carga, queda marcado como no disponible con el motivo, sin “Future exception was never retrieved” ni un `stt failed` por cada frase.
- Descargas del sidecar (silero VAD): usan `certifi` si está en el venv y, ante `CERTIFICATE_VERIFY_FAILED`, avisan de un posible antivirus inspeccionando HTTPS (nunca se desactiva la verificación).
- Ayuda: nuevo «?» “El Hey Capri no arranca / no te entiende” con los pasos del VC++ x64.
- «Modo juego» pasa a llamarse «No molestar» en toda la interfaz (menú, Ajustes, ayuda y README); las claves de config y los ids internos no cambian, así que las listas existentes siguen funcionando. Opciones: «Silenciar en esta app», «No silenciar nunca» y «Sacar de la lista».
- Ayuda: nuevo «?» en No molestar (Ajustes › Comportamiento) que explica la pantalla completa y qué hace cada opción.
- Pantalla: OpenGL ahora dice «OpenGL (experimental)» y, al elegirlo, avisa «Si Capri se vuelve invisible o transparente, volvé a Automático.»

## 0.2.1

- Win+L: rearmar el mouse hook (off→on), menú con captura explícita, resync dedupeado.

## 0.2.0

- Instalar voz con progreso, estado final y detalles colapsables; voz OmniVoice por defecto y Usar mi propia voz con `.wav` + `.txt`.
- Modelo de wake `hey_capri`, filtro que conserva despertares reales y arranque/reinicio del sidecar sin procesos huerfanos.
- Nueva persona, vista de pantalla 6C con consentimiento, ventana activa y lista de apps en el contexto.
- Modo juego 6D con despertar silenciado, opciones por juego agrupadas en Juego y exclusion de Electron, Capri y grabadores como Recordly.
- Cerebros 6E: Cursor, Codex, Gemini, OpenCode, Claude y Automatico, con fallback de Gemini para vision.
- Pistas de Pantalla, confirmacion de SIN GPU, ayuda detallada con enlaces clickeables y Atajos siempre visibles.
- Correcciones de congelamiento, hit-test, arrastre, cierre del chat, recuperacion al desbloquear y relanzamiento visible.

## 0.1.5

- Ajustes → AUDIO: botón **Instalar voz** (descarga sources a `%LOCALAPPDATA%\capri-desktop\voice`, Python 3.11, `setup.ps1`, progreso en el panel)
- Voz por defecto sin audio clonado: si `ttsRef` falta, OmniVoice usa voice-design (`ttsDesign`); **Usar mi propia voz…** copia un `.wav` + transcripción a `ref\my_ref.*`
- Botones **?** de Ajustes centrados (círculo + fila del título alineada)
- No se empaquetan ni se suben a git wavs / refs / voces clonadas
- Pantalla: pistas claras en Apariencia; confirmación antes de SIN GPU
- 6C: “mirá mi pantalla” con JPEG en memoria (opt-in + consentimiento); auto-look opcional
- 6E: Cerebro › Usar mi agente instalado (Claude, Cursor, OpenCode, Codex, Gemini CLI) + Automático
- Persona: menos burla/tsundere; más energía loca tica (ríe con él, voseo)

## 0.1.4

- Acerca de: Discord y TikTok; “Donar” queda oculto hasta que exista la URL de Ko-fi
- Enlaces externos con allowlist por host (Discord, TikTok, GitHub, keys, Ko-fi) en `about.js`
- “Acerca de…” sale del menú rápido; queda en Ajustes
- Menú rápido ya no queda vacío al abrir: se pinta desde caché y Rajdhani va precargada
- `menu:get` ligero (sin escanear CLIs, apps ni mics) y caché de CLIs 60 s
- Tests de enlaces de Acerca de y del layout del menú
- Configuración: guardar fusiona con `config.json` en disco (una edición a mano ya no borra otros ajustes) y un archivo ilegible se conserva como `config.json.bak`
- Claves: si `llm-keys` no se puede leer, se avisa y no se sobrescribe (antes podía quedar solo la clave nueva)

## 0.1.3

- Whisper: umbral ~4 GB RAM; sin `hey_jarvis` por defecto
- Cerebro: cards gratis / en mi PC / mi propia key; Anthropic y Grok/xAI; “Usar mi agente instalado” (Claude Code + OpenCode; resto TODO)
- Aviso de voz amigable si falta el sidecar (una sola vez)
- Hooks para 5 agentes (Claude Code, Codex, Antigravity, Cursor, OpenCode) con `origin` y frases que los nombran
- Permisos de agentes: alerta sticky + voz (“¡Cursor te está pidiendo permiso!…”)
- OpenCode: `session.execution.succeeded` → Stop; dedupe de PreToolUse ×N
- Buscar actualizaciones al abrir (máx. 1×/24 h, GitHub Releases; Sí abre la página)
- Ajustes › Acerca de (+ menú): versión, autor, comunidad, desarrollo, logs, updates

## 0.1.2

- Wake: "Hey Capri" / mangled forms already stripped before the LLM; wake-only opens a follow-up listen window
- Salir: confirm window stays solid (no click-through); Sí always quits; e2e clicks Sí once
- Volumen / mute solo de la música (API de Spotify o sesión de Windows del player), nunca el master
- Persona: teasing más juguetón, insultos raros
- TTS: avisa si falta un transcript de mood/ref; OmniVoice más determinista (`position_temperature` 0)
- Perf: poll de ventanas 300 ms; caricias menos IPC; rAF del dron/Capri pausados al ocultar; idle del sidecar más lento

## 0.1.1

- Ánimos de voz automáticos (burla, emoción, aburrida, seria)
- Despierta diciendo "Capri" (Whisper), además de "Hey Capri"; Ctrl+Alt+V para escuchar/detener
- Filtro de silencio: ya no "oye" cosas cuando nadie habla
- "Pon tu canción", y puede abrir apps / poner música desde el chat
- Memoria de los últimos mensajes del chat
- Pausas naturales al hablar
- Te pregunta antes de cerrarse; salida de emergencia Ctrl+Alt+Shift+Q
- Arreglos: micrófono que no abría, menú/Salir que se trababan, cuelgue al acariciarla, aviso de VRAM
- Recuperación automática si la ventana falla
