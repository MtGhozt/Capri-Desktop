"""Spoken-text cleanup: pauses, numbers, laughs, chunk splits."""
from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from tts_text import clean_for_tts, split_for_tts


class TtsTextTests(unittest.TestCase):
    def test_colon_dash_ellipsis_and_newlines_become_pauses(self):
        self.assertRegex(clean_for_tts("Spoiler: no la va a poner"), r"Spoiler\.\s+no la va a poner")
        self.assertRegex(clean_for_tts("Uno—dos…tres"), r"Uno,\s+dos\.\s+tres")
        self.assertRegex(clean_for_tts("Hola\nmundo"), r"Hola\.\s+mundo")

    def test_speaks_percent_and_celsius_drops_guillemets_and_parentheses(self):
        self.assertRegex(clean_for_tts("lluvia 80%"), r"ochenta por ciento")
        self.assertRegex(clean_for_tts("hace 24°C"), r"veinticuatro grados")
        self.assertRegex(clean_for_tts("son 19 °C"), r"diecinueve grados")
        quoted = clean_for_tts("«hola» (choom)")
        self.assertRegex(quoted, r"hola choom")
        self.assertNotRegex(quoted, r"[«»()]")
        self.assertRegex(clean_for_tts("probabilidad 100%"), r"cien por ciento")

    def test_speaks_byte_units_drive_letters_and_ipv4_with_punto(self):
        disk = clean_for_tts("Disco: C: libre 15.2 GB de 512 GB.")
        self.assertRegex(disk, r"disco C")
        self.assertRegex(disk, r"gigas")
        self.assertNotRegex(disk, r"\bGB\b")
        units = clean_for_tts("quedan 800 MB y 1 TB")
        self.assertRegex(units, r"megas")
        self.assertRegex(units, r"teras")
        ip = clean_for_tts("IP local: 192.168.1.10.")
        self.assertRegex(ip, r"punto")
        self.assertNotRegex(ip, r"\d+\.\d+\.\d+\.\d+")
        self.assertRegex(ip, r"ciento noventa y dos punto ciento sesenta y ocho")

    def test_splits_a_laugh_into_comma_beats_without_touching_real_words(self):
        self.assertEqual(clean_for_tts("¡Jajaja!"), "¡ja, ja, ja!")
        self.assertEqual(clean_for_tts("Jajaja"), "ja, ja, ja")
        self.assertEqual(clean_for_tts("jaja"), "ja, ja")
        self.assertEqual(clean_for_tts("caja"), "caja")
        self.assertEqual(clean_for_tts("trabajo"), "trabajo")
        self.assertEqual(clean_for_tts("Jajaja, tontito"), "ja, ja, ja, tontito")
        self.assertEqual(clean_for_tts("jajajajajajajaja"), "ja, ja, ja, ja")

    def test_splits_english_laughs_without_touching_normal_words(self):
        cases = [
            ("haha", "ha, ha"),
            ("hahaha", "ha, ha, ha"),
            ("HAHAHA", "ha, ha, ha"),
            ("hehe", "he, he"),
            ("hehehe", "he, he, he"),
            ("hahah", "ha, ha"),
            ("ahah", "ha, ha"),
            ("ahaha", "ha, ha"),
            ("ahahaha", "ha, ha, ha"),
            ("hahahahahahahaha", "ha, ha, ha, ha"),
            ("Hahaha, nice try!", "ha, ha, ha, nice try!"),
        ]
        for raw, expected in cases:
            with self.subTest(raw=raw):
                self.assertEqual(clean_for_tts(raw), expected)

        for word in (
            "have", "hello", "here", "happy", "head", "hat", "ahead", "aha",
            "he", "hi", "huh", "ahem", "uhoh", "behind", "behavior",
        ):
            with self.subTest(word=word):
                self.assertEqual(clean_for_tts(word), word)

    def test_splits_long_phrases_at_commas_for_omnivoice_chunks(self):
        parts = split_for_tts(
            "Hola choom, hoy apunta a lluvia leve, probabilidad alta, máx veintisiete, "
            "mín diecinueve, y mañana sigue igual en Madrid.",
            80,
        )
        self.assertGreaterEqual(len(parts), 2)
        self.assertIn(",", "|".join(parts))
        self.assertTrue(all(len(p) <= 90 for p in parts))


if __name__ == "__main__":
    unittest.main()
