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
