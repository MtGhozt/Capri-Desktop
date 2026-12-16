"""Kokoro voice and OmniVoice language id for the resolved speech lang (es|en).

OmniVoice codes are the ISO ids in omnivoice/utils/lang_map.py (english→en, spanish→es).
af_heart is an American female voice already in the shipped voices-v1.0.bin.
"""

KOKORO_ES = ("ef_dora", "es")
KOKORO_EN = ("af_heart", "en-us")


def speech_lang(language) -> str:
    raw = str(language or "es").lower().replace("_", "-")
    return "en" if raw.split("-")[0] == "en" else "es"


def kokoro_voice(language) -> tuple[str, str]:
    return KOKORO_EN if speech_lang(language) == "en" else KOKORO_ES


def omnivoice_lang(language) -> str:
    # lang_map.LANG_NAME_TO_ID: "english" → "en", "spanish" → "es"
    return "en" if speech_lang(language) == "en" else "es"
