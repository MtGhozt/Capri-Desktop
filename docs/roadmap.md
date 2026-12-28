# Capri — Roadmap (actualizado 2026-12-27)

Upstream de referencia: mochiiwuff/capri-desktop v0.4.0 (`bde7b42`). Nunca push a upstream. Desde **mochiiwuff 0.4.4 en adelante: solo ideas, nunca código** (PolyForm Noncommercial; ver la nota de licencia al final).

Varias ideas de velocidad, PC y juego vienen de **Capri 1.0.3** (referencia; solo ideas, sin código) — ver también [`THIRD_PARTY.md`](THIRD_PARTY.md).

## Hecho

Versiones publicadas y trabajo cerrado: [`../CHANGELOG.md`](../CHANGELOG.md) y el historial de git. Ya no quedan abiertos de fases anteriores: el chat al lado (0.4.2), español/inglés de punta a punta incluido interfaz y comandos directos (0.5.0), Anthropic y Grok/xAI como proveedores propios, sentir la PC con `pc-sense.js`, push-to-talk con mando (`gamepad-ptt.js`), clips sin NVIDIA vía Xbox Game Bar (Win+Alt+G), y dos pedidos en una frase (`multi-command.js`).

- **v0.5.2:** localización completa al inglés en interfaz, bandeja, actualizador, apps, voz y errores; resolución automática (`auto`) del idioma del sistema; refresco de notas de agente y limpieza de código muerto.

## Lo próximo

- **0.6.0:** lista de apps en Ajustes (mostrar/ocultar/dormir según app activa, con conciencia por monitor) + rediseño visual del chat lateral; pasada dedicada de código muerto justo después de la 0.6.0.
- **0.6.1:** pestaña/vista de Actualizaciones estilo Ankar (notas del release antes de instalar, estado visible, barra de progreso, `--force-run` al relanzar, limpiar `%TEMP%\capri-update`) + fix de `_LAUGH` en `voice/tts_text.py` para `ha/he` en inglés.
- **0.7.0:** solo WhatsApp (siempre confirmando antes de enviar, apagado jugando online).
- **0.8.0:** solo modo música al ritmo (con las animaciones existentes).
- **AMD/Intel GPU:** sin número de versión hasta conseguir tester con AMD (Kokoro en CPU mientras tanto).
- **Calidad:** revisión corta antes de cada versión solo sobre lo que cambió.
- **Media en curso:** Video «Capri now speaks English».

## Abierto, por prioridad

### P1 — Estabilidad (versiones chicas de fixes)

- Probar el fix de «Mirá mi pantalla» en una PC con dos monitores (código ya en 0.2.8).
- Que el wake word no interfiera con audífonos Bluetooth.

### P3 — Sentir la PC y juegos

- Detección por launcher, apodos de juegos («cs» = CS2), usar el juego ya abierto.
- Leer el estado del juego.
- **Pantalla (idea de la comunidad):** mejorar el contexto de pantalla que ya existe para que entienda mejor lo que ve («¿qué opinás de esto?» sobre un dibujo o modelo).
- **Lectura de texto de la ventana activa (solo ideas):** leer texto vía árbol de accesibilidad de Windows (omitiendo campos de contraseña) para mejorar el contexto de pantalla.

### Integraciones (después de juegos, idea de la comunidad)

- Leer los últimos 10–20 mensajes de WhatsApp/Discord solo desde las notificaciones de Windows.
- Escribir o llamar por WhatsApp por voz, siempre confirmando antes de enviar y preguntando cuál contacto si hay nombres repetidos; desactivado mientras se juega online.

### P4 — Cerebro y voz

- Fallback a modelos cloud gratis de Ollama (`3e6f529`).
- Voz local gratis para todos (ex Fase 7), varias voces de referencia.
- Retomar respuesta tras interrupción; decir «Capri» de nuevo mientras habla sin cortar/resetear la entrada de voz.
- **Voz con GPU AMD/Intel (idea de la comunidad):** probar DirectML (ONNX Runtime o torch-directml) empezando por Kokoro en ONNX; OmniVoice depende de CUDA y queda solo NVIDIA. ROCm en Windows todavía no es confiable. Necesita un tester con AMD. Mientras tanto, AMD usa Kokoro por CPU (el perfil automático lo recomienda).
- **Memoria por voz/chat (solo ideas):** «acordate de que…», «olvidate de…», «¿qué recordás de mí?» sobre `memory.md`.
- **Posponer recordatorios (solo ideas):** «10 min más» al sonar.
- **Salida de audio por voz (solo ideas):** cambiar entre auriculares y parlantes por voz.

### P5 — Personalidad y diversión

- Tirarla y que rebote/se cuelgue de las ventanas (upstream 0.5.0). **Seguirte entre monitores — arrastrar (hecho en 0.4.2):** mover el overlay al monitor bajo el cursor al arrastrar; tirar/rebotar sigue pendiente.
- Vínculo que crece con el tiempo y humor que sigue en el chat (enojada si la tirás).
- Recostarse en el borde de vez en cuando, selector de estilo de ventanas, abrir Roblox por nombre.
- **Animaciones (idea de la comunidad):** animación de música (sentada en la burbuja con audífonos); animaciones de estados de ánimo; reaccionar si la tirás muy seguido; respuesta especial al hacer clic en su cara. Sentarse en las ventanas ya existe. **En pausa hasta conseguir animador/a.**
- **Modo zoom/acercamiento (idea de la comunidad):** no es solo agrandar a Capri: una animación nueva donde se acerca a la pantalla y molesta un poco, a modo de juego. **En pausa hasta conseguir animador/a.**
- **Modo música:** escuchar el audio del sistema, detectar BPM y moverse al ritmo (solo escucha, sin tocar juegos).
- **Pausas de salud (solo ideas):** avisar tras ~2 h sin 5 min reales de inactividad, nunca jugando, posponer 30 min, desactivable.

### Sin fecha, no agendado

- Login real de Google (OAuth) para crear eventos sin abrir el navegador; por ahora queda como idea.
- Búsqueda web corta opcional para preguntas del día cuando el cerebro lo soporte (sin convertir a Capri en un buscador de reportes largos).

## Descartado

- Celos que cierran páginas de otras IAs: cierra pestañas del usuario.

## Ideas e inspiraciones (revisado 2026-12-27)

- **Upstream mochiiwuff** (referencia; desde 0.4.4 solo ideas, nunca código): mirar la pantalla cuando se le pide (`e09878d`); sentir la PC: CPU, batería, red, USB, juegos (`2024660`); notar lo que conectás: teléfono, control, audífonos, cargador (`f167fd6`); enojarse después de que la tiran o celos de otra IA (`f7685d2`); buscar archivos y abrir la carpeta (`3cd5377`, `7d6cc1b`); abrir juegos de Roblox por nombre (`135d6b8`).
- **dark-anishi/capri-desktop-noir** (referencia): volumen de música sincronizado aparte del sistema (`b959290`); recuperar input del mouse y limpiar overlay de forma segura (`8e6a699`).
- **lachydotmcg** (solo ideas, nada de código): no repetirse en el chat de voz; apodos de juegos («cs» = Counter-Strike 2); usar el juego ya abierto en vez de abrir otra copia; que el wake word no interfiera con audífonos Bluetooth; dejar YouTube sonando; tamaño configurable; GitHub Pages, aviso SmartScreen, copiar detalles de error.
- **Capri 1.0.3** (misma línea que `lachydotmcg/capri-desktop`; referencia, solo ideas, nada de código): velocidad de respuesta (TTS por frase, tiempos en el log), acciones de PC y ventanas, modo música al ritmo, y límites claros en juegos (comentar, no controlar).
- Arte del chat al lado de la comunidad, por **panconmayonesa**: [`media/capri-chat.png`](media/capri-chat.png).
- Los hooks locales de Cursor y el plugin/eventos de OpenCode no necesitan API: avisan a Capri por el WebSocket local.

> **Licencia del upstream:** desde 0.4.4 mochiiwuff/capri-desktop está bajo **PolyForm Noncommercial 1.0.0**: desde ahí, solo ideas, nunca código de esas versiones. Ver [`THIRD_PARTY.md`](THIRD_PARTY.md).
