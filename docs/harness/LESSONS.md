# LESSONS

Only agent-process mistakes that cost time (tokens, repeats, wrong paths). One line each.
Product bug patterns live in `docs/harness/BUGS.md`.

- **Gemini default:** it must stay `gemini-flash-lite-latest`; other defaults cost quota/latency.
- **PowerShell `Set-Content`/`>`/`Out-File`:** writes BOM or UTF-16 and corrupts files. Write UTF-8 without BOM (`[IO.File]::WriteAllText` with `UTF8Encoding($false)`) or use the editor tools.
- **mochiiwuff 0.4.4+:** PolyForm Noncommercial. Take ideas only, never code.
- **`src/main/main.js` line-count ratchet:** `test/size-limits.test.js` fails if it grows. Put new logic in a new module; lower the number when you shrink it, never raise it.
- **`voice/stt.py` line ratchet:** it is not on the allowlist, so it stays ≤600. A new helper has to replace lines.
- **PowerShell edits:** double-quoted strings eat backticks and ${...} (mangled a JS template literal); edit with the StrReplace tool or single-quoted here-strings.
- **Side-chat "silence":** check `voice.log` for `speak queued` / `talking` before rewriting TTS. `stop_speak` id 0 still means "whatever is live" in the sidecar.
