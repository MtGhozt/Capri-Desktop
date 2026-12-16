# Soporte

Problemas comunes, de síntoma a arreglo. Antes de escribir en Discord, probá **Ajustes → Acerca de → Diagnóstico → Copiar reporte** (sale sin rutas ni claves) y adjuntá el reporte. Si te piden el log completo, **Acerca de → Abrir log** lo muestra en el Explorador. En burbujas de error: **Copiar error**; en la instalación de voz: **Copiar detalles**.

## Clics bloqueados después de arrancar

**Síntoma:** Capri o el escritorio no reciben clics (el overlay se come el mouse).

**Causa:** click-through del overlay quedó mal tras un foco/arranque.

**Arreglo:** clic derecho en el icono de Capri en la bandeja → **Destrabar clics**. Si el menú no abre, `Ctrl+Alt+Shift+Q` cierra Capri.

## «Instalar voz» falla con 0x80070660 o 1632

**Síntoma:** el instalador de Python que abre Capri (o `voice/setup.ps1`, que usa `py -3.11`) termina con esos códigos.

**Causa:** el instalador de python.org / winget choca con builds de Windows Insider.

**Arreglo:** instalá **Python 3.11** desde la **Microsoft Store** y comprobá en PowerShell:

```powershell
py -3.11 --version
```

Después volvé a **Ajustes → Oído → Instalar voz**.

## «Hey Capri» no pudo arrancar / «DLL load failed»

**Síntoma:** la voz no arranca y `voice.log` muestra un error de DLL (`onnxruntime`, `ctranslate2`, …).

**Causa:** falta el Microsoft Visual C++ Redistributable x64.

**Arreglo:** instalá [VC++ 2015-2022 x64](https://aka.ms/vs/17/release/vc_redist.x64.exe), **reiniciá la PC** y abrí Capri.

## `CERTIFICATE_VERIFY_FAILED`

**Síntoma:** al instalar voces, modelos o claves, Python falla con `CERTIFICATE_VERIFY_FAILED`. Capri puede quedar en «Descargando voz…» o avisar que no pudo bajar la voz.

**Causa:** el antivirus o un proxy está inspeccionando HTTPS y rompe la cadena de certificados.

**Arreglo:** desactivá un momento el escaneo HTTPS del antivirus (o agregá excepción para Capri y `python.exe`) y tocá **Reintentar** en Ajustes › Voz. **No** desactives la verificación SSL.

## Claude Code aparece como «No instalado»

**Síntoma:** Capri no detecta Claude Code aunque esté instalado.

**Causa:** `%USERPROFILE%\.local\bin` no está en el `PATH`.

**Arreglo:** agregá esa carpeta al `PATH` del usuario y reiniciá Capri (o abrí una consola nueva).

## PC sin GPU: la voz tarda muchísimo la primera vez

**Síntoma:** al activar voz, la primera carga tarda minutos.

**Causa:** sin GPU, Whisper corre en CPU y los modelos se cargan desde disco.

**Arreglo:** esperá la primera carga (puede tardar ~3 minutos); las siguientes son más rápidas. Si no querés esperar, usá **BLIPS**.

## LM Studio no responde

**Síntoma:** Capri dice que no hay cerebro local.

**Causa:** no hay un modelo descargado o el servidor no está levantado.

**Arreglo:** descargá un modelo en LM Studio y arrancá el servidor (`lms server start`, luego `lms load …`). Alternativa sin GPU: una clave gratis de **Gemini** en [aistudio.google.com/apikey](https://aistudio.google.com/apikey) o **Groq**.

## ¿Dónde están los logs? ¿Cómo copio el error?

**Carpeta:** `%APPDATA%\capri-desktop\logs\` (el de voz es `voice.log`).

| Qué querés | Dónde |
| --- | --- |
| Abrir el log en el Explorador | **Ajustes → Acerca de → Abrir log** |
| Reporte seguro (sin rutas ni claves) | **Ajustes → Acerca de → Diagnóstico → Copiar reporte** |
| Texto de una burbuja de error | botón **Copiar error** en la burbuja |
| Salida de «Instalar voz» | **Copiar detalles** en Ajustes › Oído y voz |

Adjuntá eso en Discord **#bugs**.

---

# Support (English)

Common issues, symptom → fix. Before Discord: **Settings → About → Diagnose → Copy report** (no paths or keys). Full log: **About → Open log** in File Explorer. On error bubbles: **Copy error**; on voice install: **Copy details**.

## Clicks blocked after startup

**Symptom:** Capri or the desktop does not receive clicks (overlay eats the mouse).

**Cause:** overlay click-through stuck after focus/startup.

**Fix:** right-click the tray icon → **Unlock clicks**. If the menu will not open, **Ctrl+Alt+Shift+Q** quits Capri.

## “Install voice” fails with 0x80070660 or 1632

**Symptom:** the Python installer Capri opens (or `voice/setup.ps1` via `py -3.11`) exits with those codes.

**Cause:** python.org / winget installers clash with Windows Insider builds.

**Fix:** install **Python 3.11** from the **Microsoft Store**, then in PowerShell:

```powershell
py -3.11 --version
```

Run **Settings → Ear & voice → Install voice** again.

## “Hey Capri” failed to start / “DLL load failed”

**Symptom:** voice does not start; `voice.log` shows a DLL error (`onnxruntime`, `ctranslate2`, …).

**Cause:** missing Microsoft Visual C++ Redistributable x64.

**Fix:** install [VC++ 2015–2022 x64](https://aka.ms/vs/17/release/vc_redist.x64.exe), **reboot**, reopen Capri.

## `CERTIFICATE_VERIFY_FAILED`

**Symptom:** installing voices, models, or keys fails with `CERTIFICATE_VERIFY_FAILED`. Capri may hang on “Downloading voice…” or say the voice could not download.

**Cause:** antivirus or a proxy is inspecting HTTPS and breaks the certificate chain.

**Fix:** pause HTTPS scanning briefly (or except Capri and `python.exe`) and tap **Retry** in Settings › Voice. **Do not** disable SSL verification.

## Claude Code shows as “Not installed”

**Symptom:** Capri does not detect Claude Code although it is installed.

**Cause:** `%USERPROFILE%\.local\bin` is not on `PATH`.

**Fix:** add that folder to the user `PATH` and restart Capri (or open a new shell).

## PC without GPU: voice is very slow the first time

**Symptom:** enabling voice, the first load takes minutes.

**Cause:** without a GPU, Whisper runs on CPU and models load from disk.

**Fix:** wait for the first load (~3 minutes); later loads are faster. Or use **BLIPS** if you do not want to wait.

## LM Studio does not respond

**Symptom:** Capri says there is no local brain.

**Cause:** no model downloaded or the server is not running.

**Fix:** download a model in LM Studio and start the server (`lms server start`, then `lms load …`). Without a GPU: a free **Gemini** key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey) or **Groq**.

## Where are the logs? How do I copy an error?

**Folder:** `%APPDATA%\capri-desktop\logs\` (voice: `voice.log`).

| Goal | Where |
| --- | --- |
| Open log in Explorer | **Settings → About → Open log** |
| Safe report (no paths or keys) | **Settings → About → Diagnose → Copy report** |
| Text from an error bubble | **Copy error** on the bubble |
| “Install voice” output | **Copy details** in Settings › Ear & voice |

Attach that in Discord **#bugs**.

## Language (0.5.0+)

**Symptom:** UI or voice replies are in the “wrong” language.

**Cause:** **Settings → Behavior → Language** is set to a fixed language, or Automatic resolved from Windows locale.

**Fix:** set **Language** to **Español**, **English**, or **Automatic (system)** and restart Capri if tray labels look stale. Voice commands work in both languages when the sidecar is installed; TTS picks Kokoro/OmniVoice voices for `es` or `en`.
