"""Kokoro voice and OmniVoice language id follow es|en. No model download."""
import unittest
from pathlib import Path
from unittest.mock import MagicMock

import numpy as np

import tts
from tts_lang import kokoro_voice, omnivoice_lang


def _lang_map_ids():
    """Read lang_map.py without importing the omnivoice package (that loads torch)."""
    import importlib.util
    path = Path(tts.__file__).resolve().parent / ".venv" / "Lib" / "site-packages" / "omnivoice" / "utils" / "lang_map.py"
    spec = importlib.util.spec_from_file_location("capri_lang_map", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.LANG_NAME_TO_ID


class TtsLangTests(unittest.TestCase):
    def test_codes_match_omnivoice_lang_map(self):
        names = _lang_map_ids()
        self.assertEqual(omnivoice_lang("en"), names["english"])
        self.assertEqual(omnivoice_lang("es"), names["spanish"])
        self.assertEqual(omnivoice_lang("en-US"), names["english"])
        self.assertEqual(omnivoice_lang(None), names["spanish"])

    def test_kokoro_voice_per_lang(self):
        self.assertEqual(kokoro_voice("es"), ("ef_dora", "es"))
        self.assertEqual(kokoro_voice("en"), ("af_heart", "en-us"))
        self.assertEqual(kokoro_voice("EN"), ("af_heart", "en-us"))

    def test_kokoro_speak_uses_the_lang_voice(self):
        engine = tts.KokoroTTS(Path("."), lambda *_a: None)
        engine._kokoro = MagicMock()
        engine._kokoro.create.return_value = (np.zeros(1, dtype=np.float32), 24000)
        engine.speak("Hello", language="en")
        engine.speak("Hola", language="es")
        en, es = engine._kokoro.create.call_args_list
        self.assertEqual(en.kwargs["voice"], "af_heart")
        self.assertEqual(en.kwargs["lang"], "en-us")
        self.assertEqual(es.kwargs["voice"], "ef_dora")
        self.assertEqual(es.kwargs["lang"], "es")

    def test_omnivoice_speak_language_only_in_design_mode(self):
        seen = []

        def capture(kw):
            seen.append(kw)
            return np.zeros(1, dtype=np.float32)

        clone = tts.OmniVoiceTTS(Path("."), lambda *_a: None, None, None)
        clone._model = object()
        clone._prompt = object()
        clone._design = False
        clone._generate_chunk = capture
        seen.clear()
        clone.speak("Hello", language="en")
        clone.speak("Hola", language="es")
        self.assertNotIn("language", seen[0])
        self.assertNotIn("language", seen[1])

        design = tts.OmniVoiceTTS(Path("."), lambda *_a: None, None, None)
        design._model = object()
        design._design = True
        design._generate_chunk = capture
        seen.clear()
        design.speak("Hello", language="en")
        design.speak("Hola", language="es")
        self.assertEqual(seen[0]["language"], "en")
        self.assertEqual(seen[1]["language"], "es")


if __name__ == "__main__":
    unittest.main()
