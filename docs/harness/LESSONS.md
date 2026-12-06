# LESSONS

Only real mistakes that cost time. One line each: symptom → rule.

- **Gemini default:** it must stay `gemini-flash-lite-latest`; other defaults cost quota/latency.
- **OmniVoice on low VRAM:** fall back to Kokoro, never to CPU. See `voice/tts_runtime.py`, `test/voice-tts-fallback.test.js`.
- **PowerShell `Set-Content`/`>`/`Out-File`:** writes BOM or UTF-16 and corrupts files. Write UTF-8 without BOM (`[IO.File]::WriteAllText` with `UTF8Encoding($false)`) or use the editor tools.
- **mochiiwuff 0.4.4+:** PolyForm Noncommercial. Take ideas only, never code.
- **`src/main/main.js` line-count ratchet:** `test/size-limits.test.js` fails if it grows. Put new logic in a new module; lower the number when you shrink it, never raise it.
- **Overlay click-through:** after any focus/style/window change, restore `setIgnoreMouseEvents` or the overlay swallows clicks (or becomes stuck).
- **Reminder dedupe on "sí":** confirming twice saved the same reminder twice. Dedupe in the pure helper (`test/reminders.test.js`).
- **PowerShell edits:** double-quoted strings eat backticks and ${...} (mangled a JS template literal); edit with the StrReplace tool or single-quoted here-strings.
- **New voice/*.py module → add it to voice-install.js copy list (guard test enforces it).**
