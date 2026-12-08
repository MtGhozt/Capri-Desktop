# Capri

Compañera de escritorio con el personaje **Capri** (*Cyberpunk: Edgerunners 2*): overlay siempre encima, chat, música, apps y (opcional) micrófono. Fan project basado en [mochiiwuff/capri-desktop](https://github.com/mochiiwuff/capri-desktop).

**Gratis para siempre.** No se vende. Donaciones (si las hubiera) no desbloquean nada.

## ☕ Apoyá a Capri
Capri es y siempre va a ser gratis. Si te gusta y querés ayudar a que siga creciendo:
[![Ko-fi](https://img.shields.io/badge/Ko--fi-Apoyar-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/mtghozt)

> Fan art. **No** afiliado a CD PROJEKT RED. Licencia PolyForm Noncommercial — [LICENSE](LICENSE), [CREDITS.md](CREDITS.md).

**Versión:** `0.4.3` (publicada, etiqueta `v0.4.3`). El instalador más reciente está en [Releases](https://github.com/MtGhozt/Capri-Desktop/releases).

**Novedades recientes (0.4.3):** chequeo de **espacio en disco** antes de OmniVoice; OmniVoice sin triton (hub + reintento); **cache HF** propia y reutilización del cache del usuario; **mic** a tasa nativa WASAPI con un fallback al predeterminado. En **0.4.2:** chat al lado, entre monitores, OmniVoice null bytes; concepto del chat: **panconmayonesa**. En **0.4.1:** certificados Windows + **Reintentar**; menos RAM en reposo. En **0.4.0:** actualización con un clic; acciones rápidas; **Sentir la PC**; interruptores por habilidad.

<img src="docs/media/capri-desktop.png" alt="Capri en el escritorio" width="100%">

---

## Próximamente

Detalle y prioridad en [`docs/roadmap.md`](docs/roadmap.md) (wake word con Bluetooth, más voz/cerebro, ideas de la comunidad). Nada de eso es de pago: las donaciones, si aparecen, no desbloquean nada.

---

## 1. Qué es

Overlay sin bordes, siempre encima. Vive en tu escritorio: puedes arrastrarla, acariciarle la cabeza, plegarla al widget `CAPRI // DORMANT`, o dejarla en forma de máscara / biochip / dron ligero.

<img src="docs/media/capri-standing.png" alt="Capri de pie" width="480">
<img src="docs/media/capri-chat.png" alt="Caja de chat" width="480">
<img src="docs/media/capri-talking.png" alt="Burbuja hablando" width="480">
<img src="docs/media/capri-menu.png" alt="Menú clic derecho" width="480">

---

## 2. Inicio rápido (sin código)

1. Bajá el instalador más reciente (`Capri-Setup-*.exe`) desde [Releases](https://github.com/MtGhozt/Capri-Desktop/releases).
2. Si SmartScreen dice *Windows protegió tu PC* → **Más información** → **Ejecutar de todas formas**. Aparece porque el instalador **no está firmado** (el certificado de firma es de pago), no porque haya un virus. Para comprobar que la descarga llegó completa, usá `SHA256SUMS.txt`, que está en la misma página de [Releases](https://github.com/MtGhozt/Capri-Desktop/releases).
3. Instala y abre **Capri**. No hace falta Node.js ni admin.

**Menú:** clic derecho sobre ella, o el icono de la bandeja (en Windows 11 a menudo está detrás de **^**).

La primera vez, si no hay LM Studio/Ollama local ni clave en la nube, Capri puede abrir **Ajustes → Cerebro** para que elijas cómo habla.

---

## 3. Su cerebro

**Clic derecho → Ajustes… → Cerebro.** Grupos: **Gratis** (LM Studio, OpenRouter), **Gratis con límite** (Gemini, Groq) y **De pago** (OpenAI, Anthropic, DeepSeek, Mistral, xAI); más abajo **Agentes instalados** si hay CLIs. Pegá la Key si hace falta, tocá **Probar** y pasá a **Activo**. Las claves quedan cifradas en tu PC (`safeStorage`; no van al repo ni a los logs).

**Compartir pantalla / memoria con la nube** está **apagado** por defecto. Personalidad y memoria: **Ajustes → Memoria y personalidad**. Prioridad de cerebros: en Cerebro o en el overlay (**Proveedor** ↑/↓).

---

## 4. Voz (opcional)

El instalador público **no** trae Python ni los modelos. Flujo actual:

1. Instalá **Python 3.11** ([python.org 3.11.9](https://www.python.org/downloads/release/python-3119/), marcá **Add python.exe to PATH**).
2. En Capri: **Ajustes → Oído y voz → Instalar voz** (barra de progreso + **Ver detalles** / copiar). No hace falta PowerShell a mano.
3. **OmniVoice** solo con GPU NVIDIA (si no, Kokoro / blips). **Respuesta:** `VOZ` / `BLIPS` / `SILENCIO`.
4. Hablar: **«Hey Capri»**, **Tecla para hablar** (Ajustes → Oído y voz; por defecto `Ctrl+Alt+V`), chat con `Ctrl+Alt+T`. Si «Hey Capri» no arranca por DLL: **Instalar VC++ x64**.

Log: `%APPDATA%\capri-desktop\logs\voice.log` — reportá en Discord **#bugs**. Detalle de desarrollo: [`docs/voz.md`](docs/voz.md).

---

## 5. Qué puede hacer (hoy)

- **Chat** en la burbuja (`TÚ > …`), personalidad cyberpunk corta; varios comandos en una frase.
- **Cerebro:** LM Studio / Ollama, keys en la nube, agentes CLI; prioridad de fallback en Ajustes o en el overlay.
- **Voz (opcional):** wake «Hey Capri», STT, OmniVoice (NVIDIA) o Kokoro; TTS por frase (más rápida); si no hay VRAM suficiente, fallback automático a Kokoro; clone propio en Ajustes → Oído y voz.
- **Hora local**, y si configurás ciudad: **clima** y **feriados** (sin inventar si no hay red).
- **Timers y recordatorios** persistentes (burbuja + voz); aviso anticipado; editar en **Ajustes → Recordatorios**; abrir en Google Calendar sin login.
- **Búsquedas rápidas** («buscame X en Google / Spotify») y **«¿qué sabés hacer?»** local, sin gastar modelo.
- **Mirá mi pantalla** a pedido (con consentimiento); la foto no queda en disco.
- **Actualizar con un clic** en Ajustes › Acerca de (baja el instalador, verifica SHA-256 y lo lanza).
- **Acciones rápidas de PC** sin modelo (PC lenta, internet, ventana perdida, brillo, …); liberar espacio / `winget` siempre preguntan antes.
- **Sentir la PC:** avisa si conectás auriculares/mando/celu o cargador, o si CPU/batería andan mal (local, sin nube).
- **Habilidades con interruptor** en Ajustes › Comportamiento (apagá lo que no uses).
- **Reposo:** Whisper y el modelo de LM Studio que cargó Capri se descargan tras un rato sin uso.
- **Ajustes:** `Ctrl+F` busca en todas las pestañas; **Probar micrófono** en Oído y voz.
- **Agentes** (Claude Code, Cursor, OpenCode, …): hooks locales; Capri avisa cuando trabajan o piden permiso.
- **Mis apps:** abrir / cerrar programas, juegos y enlaces de su lista.
- **Música** (Namida por defecto; Spotify y **YouTube Music** en navegador opcionales): play, pausa, siguiente, “pon \<tema\>”, “pon tu canción”; volumen solo de la música.
- **Modo juego** en Ajustes › Comportamiento › En juegos: **No molestar** (default) o **Comentar**; visible/fijada sobre juegos en ventana sin capturar clics; apps de trabajo no cuentan como juego.
- **Energía del PC** con confirmación; **Diagnóstico** en Acerca de (copiar reporte / abrir log); bandeja **Destrabar clics** si el overlay se come los clics.
- **Formas:** DORMANT, máscara, biochip, poses; caricias y saludos configurables; «Iniciar con Windows».

<img src="docs/media/capri-drone.png" alt="Dron en No molestar" width="480">
<img src="docs/media/capri-star.png" alt="Momento estrella" width="480">

---

## 6. Atajos

| Atajo | Qué hace |
| --- | --- |
| **Ctrl+Alt+V** | Hablar / dejar de escuchar (push-to-talk; hace falta sidecar de voz) |
| **Ctrl+Alt+Shift+Q** | Salida de emergencia (sin Sí/No; también corta el sidecar) |
| **Bandeja → Salir** dos veces (&lt; 10 s) | La 1.ª pide confirmación; la 2.ª sale sin esperar el Sí |
| Ctrl+Alt+C | Guardar / sacar (biochip) |
| Ctrl+Alt+T | Abrir chat |
| Ctrl+Alt+M (u otro libre) | Cerrar menú a la fuerza |

---

## 7. Requisitos

- **Windows 10/11, 64-bit**
- **Micrófono:** solo si quieres voz / wake word
- **Cerebro en la nube (Gemini, etc.):** basta con una clave; sirve en PCs modestas
- **LM Studio local:** más RAM/VRAM; orientativo ~Q4:

| Hardware | Ejemplos razonables |
| --- | --- |
| CPU / sin GPU | modelos ~1B–3B |
| ~4 GB VRAM | ~3B–4B |
| ~8 GB VRAM | p. ej. `google/gemma-4-e2b`, ~7–8B |
| ~12 GB+ | modelos más grandes (E4B, 12B–14B, …) |

---

## 8. ¿Es seguro? ¿Qué sale de la PC?

| Modo | Qué sale |
| --- | --- |
| **LM Studio** | El chat no va a internet: `127.0.0.1` |
| **Nube** | Solo el texto del chat (y pantalla/memoria **si** las activas) al proveedor que elegiste |
| **Claves** | Quedan en tu usuario, cifradas. No se suben al repo ni se escriben en logs |
| **Voz / mic** | Procesamiento local en el sidecar; el audio no se manda a un servicio de voz de Capri |

SmartScreen avisa porque el `.exe` **no está firmado**, no porque haya telemetría oculta. El `SHA256SUMS.txt` de cada release trae el hash del instalador: comparalo si querés confirmar que la descarga es la original y llegó entera.
Código en este repo; el instalador se genera con `pnpm dist`.

**Logs:** `%APPDATA%\capri-desktop\logs\` (p. ej. `voice.log`).  
**Config:** `%APPDATA%\capri-desktop\config.json`.

---

## 9. FAQ / problemas

Si algo no arranca, mirá [`docs/SOPORTE.md`](docs/SOPORTE.md) (síntoma → causa → arreglo). Antes de reportar: **Ajustes → Acerca de → Diagnóstico → Copiar reporte**. Si te piden el log, usá **Abrir log** (abre `voice.log` en el Explorador) y adjuntalo en Discord **#bugs**.

| Problema | Qué probar |
| --- | --- |
| **No detecta el mic** | Ajustes → Oído y voz → Micrófono **ACTIVO**; elige dispositivo. Sin «Instalar voz» no hay lista útil. |
| **«Hey Capri» no arranca** | Ajustes → Oído y voz → **Instalar VC++ x64**; reiniciá. Log: `voice.log` → Discord **#bugs**. |
| **Wake word flojo** | Sensibilidad de la palabra en Oído y voz; «Pausa antes de cortar»; revisá `voice.log`. |
| **Aviso de VRAM** | LM Studio + OmniVoice pelean GPU: bajá el modelo local, usá key en la nube, o **BLIPS**. |
| **Clics bloqueados / overlay trabado** | Bandeja → **Destrabar clics**. Si no cierra: `Ctrl+Alt+Shift+Q`, o **Salir** dos veces. Menú pegado: bandeja → Cerrar menú. |
| **Voz no baja / certificado SSL** | Antivirus inspeccionando HTTPS: pausá el escaneo un momento y **Reintentar** en Ajustes › Voz. Ver [`docs/SOPORTE.md`](docs/SOPORTE.md). |
| **Invisible / transparente** | Ajustes → Apariencia → Pantalla: volvé a **Automático (recomendado)** (evitar **OpenGL (experimental)** si falla). |
| **¿Habla en voz alta?** | Por defecto **BLIPS**. **VOZ** con «Instalar voz» + GPU NVIDIA (OmniVoice). |
| **¿Mac / Linux?** | Solo **Windows 10/11 64-bit**. No hay builds para Mac ni Linux. |

---

## 10. Créditos y licencia

- Arte y código original: **mochiiwuff** — [mochiiwuff/capri-desktop](https://github.com/mochiiwuff/capri-desktop)
- Este fork: **PolyForm Noncommercial 1.0.0** — [LICENSE](LICENSE), detalle en [CREDITS.md](CREDITS.md)
- Capri es **fan art** de *Cyberpunk: Edgerunners 2*. **No** afiliado a CD PROJEKT RED / Studio Trigger.

---

# Capri (English, short)

Desktop companion overlay as **Capri** (*Cyberpunk: Edgerunners 2*), based on [mochiiwuff/capri-desktop](https://github.com/mochiiwuff/capri-desktop). **v0.4.3** published (disk check before OmniVoice, HF cache reuse, WASAPI native mic rate). Prior **v0.4.2:** side chat, multi-monitor drag, OmniVoice null-byte repair. Download the latest installer from [Releases](https://github.com/MtGhozt/Capri-Desktop/releases); SmartScreen → *More info* → *Run anyway*. Windows 10/11 64-bit only.

**Brain:** LM Studio / Ollama locally, or free NVIDIA/Gemini keys, or OpenRouter, Groq, OpenAI, Mistral, DeepSeek in **Settings → Cerebro**. Keys stay on your PC (`safeStorage`).

**Voice (optional):** not in the public installer. Without the local `voice/` sidecar she uses **typing blips** (default) or silence. With a sidecar: wake (“Hey Capri” / “Capri”), **Ctrl+Alt+V**, Whisper STT on CPU; sentence-by-sentence TTS with low-VRAM fallback to Kokoro; cloned Capri reference audio is **not** shipped — without it you get blips / Kokoro, not her clone. Mood refs live under `voice/ref/` when you set that up yourself.

**Can do:** text chat, optional voice (OmniVoice/Kokoro), one-click update (SHA-256), offline PC quick actions (cleanup/`winget` ask first), Sentir la PC, per-skill toggles, idle unload for Whisper/LM Studio, Ctrl+F + mic test in Settings, timers/reminders (+ Calendar link), quick searches, look-at-screen with consent, agent hooks, Mis apps, music (Namida/Spotify/YouTube Music), game mode (Do Not Disturb vs Comment), Diagnose, tray **Destrabar clics**, PC power with confirm.

**Quit stuck:** tray **Destrabar clics**, **Ctrl+Alt+Shift+Q**, or tray **Salir** twice. Logs: `%APPDATA%\capri-desktop\logs\` (or **Settings → About → Open log**; **Diagnose → Copy report** / bubble **Copiar error** for Discord). Fan project — not affiliated with CD PROJEKT RED. See [CREDITS.md](CREDITS.md) / [LICENSE](LICENSE).
