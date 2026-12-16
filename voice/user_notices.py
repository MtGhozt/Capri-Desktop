"""User-facing sidecar notices (es|en). Resolved from engine cfg language."""

from __future__ import annotations

_MSGS = {
    "es": {
        "kokoro_download": (
            "No pude bajar la voz: tu antivirus o proxy está bloqueando la conexión segura. "
            "Probá desactivar el escaneo HTTPS del antivirus un momento y tocá Reintentar en Ajustes › Voz."
        ),
        "voice_loaded": "Ya cargó tu voz.",
        "clone_transcript": "No pude usar tu voz clonada: falta la transcripción. Uso la voz normal.",
        "damaged_install": "Tu instalación de voz está dañada. Usá Reinstalar voz.",
        "omni_need": "Tu voz necesita OmniVoice; marcá OmniVoice en Ajustes › Oído y reinstalá la voz (requiere NVIDIA).",
        "omni_torch": "Esta versión de Torch no puede usar tu GPU para clonar voz; uso la voz normal.",
        "omni_vram": "La GPU no tiene memoria libre suficiente para clonar voz; uso la voz normal.",
        "omni_fail": "No pude cargar tu clon de voz; uso la voz normal. El motivo está en el log.",
        "nospace": "No hay espacio libre en {drive}: hace falta al menos {need} GB para bajar OmniVoice. Liberá espacio y tocá Reintentar en Ajustes › Oído y voz.",
    },
    "en": {
        "kokoro_download": (
            "Could not download voice: your antivirus or proxy is blocking the secure connection. "
            "Try pausing HTTPS scanning briefly and tap Retry in Settings › Hearing & voice."
        ),
        "voice_loaded": "Your voice finished loading.",
        "clone_transcript": "Could not use your voice clone: transcript missing. Using the default voice.",
        "damaged_install": "Your voice install is damaged. Use Reinstall voice.",
        "omni_need": "Your voice needs OmniVoice; enable OmniVoice in Settings › Hearing & voice and reinstall voice (requires NVIDIA).",
        "omni_torch": "This Torch build cannot use your GPU for voice clone; using the default voice.",
        "omni_vram": "The GPU does not have enough free memory for voice clone; using the default voice.",
        "omni_fail": "Could not load your voice clone; using the default voice. See the log for details.",
        "nospace": "Not enough free space on {drive}: need at least {need} GB to download OmniVoice. Free space and tap Retry in Settings › Hearing & voice.",
    },
}


def ui_lang(code: str | None) -> str:
    return "en" if str(code or "").lower().startswith("en") else "es"


def notice(key: str, lang: str | None = None, **fmt) -> str:
    text = _MSGS[ui_lang(lang)][key]
    return text.format(**fmt) if fmt else text


def fallback_message(err, lang=None, *, disk_fallback_message) -> str:
    if (disk_msg := disk_fallback_message(err, lang)):
        return disk_msg
    text = str(err or "").lower()
    if "no module named 'torch'" in text or "no module named 'omnivoice'" in text:
        return notice("omni_need", lang)
    if "not supported by torch" in text:
        return notice("omni_torch", lang)
    if "vram" in text or "out of memory" in text or " oom" in text:
        return notice("omni_vram", lang)
    return notice("omni_fail", lang)