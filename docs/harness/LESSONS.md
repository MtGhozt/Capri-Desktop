# LESSONS

Only agent-process mistakes that cost time (tokens, repeats, wrong paths). One line each.
Product bug patterns live in `docs/harness/BUGS.md`.

- **Gemini default:** keep `gemini-flash-lite-latest` — enforced in tests; see `docs/harness/TESTING.md`.
- **PowerShell `Set-Content`/`>`/`Out-File`:** writes BOM or UTF-16 and corrupts files. Write UTF-8 without BOM (`[IO.File]::WriteAllText` with `UTF8Encoding($false)`) or use the editor tools.
- **mochiiwuff 0.4.4+:** PolyForm Noncommercial. Take ideas only, never code.
- **`src/main/main.js` line-count ratchet:** see `docs/harness/TESTING.md` (split modules; lower the limit when you shrink, never raise it).
- **`voice/stt.py` line ratchet:** it is not on the allowlist, so it stays ≤600. A new helper has to replace lines.
- **PowerShell edits:** double-quoted strings eat backticks and ${...} (mangled a JS template literal); edit with the StrReplace tool or single-quoted here-strings.
- **Side-chat "silence":** check `voice.log` for `speak queued` / `talking` before rewriting TTS. `stop_speak` id 0 still means "whatever is live" in the sidecar.
