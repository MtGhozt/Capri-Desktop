# BUGS

Known product bug patterns. Symptom → root cause → fix → guard test.
If a symptom matches, start from that fix before inventing a new one.

- **Voice sidecar crash `No module named X`:** `voice/X.py` exists in the repo but was never added to `VOICE_FILES` in `src/main/voice-install.js`, so managed installs under `%LOCALAPPDATA%\capri-desktop\voice` lack it. → Add the file to the copy list (app sync refreshes existing installs). → `test/voice-install.test.js` import/copy-list guard.
- **Clicks eaten after boot / across the desktop:** overlay `setIgnoreMouseEvents` desynced from the click-through flag after show/focus/style changes. → Startup `menuGuard.enforce` + tray **Destrabar clics**; always reapply after focus/style. → `test/menu-guard.test.js`, `test/screen-look.test.js`.
- **Clicks eaten while a Cursor/Claude agent works (click-through still "on"):** hook `PreToolUse`/`PostToolUse` storms drive visual reactions that can steal foreground (`show`/`focus`/`moveTop`/`setAlwaysOnTop`); the user's first click only re-focuses their window. → Throttle tool-burst reactions (`hook-react.js`); never focus from the bridge path; log win ops + focus-steal. → `test/hook-react.test.js`. Real focus behavior: not verified by eye.
- **Lag spikes every ~20s:** PowerShell window/`pc-sense` polling was too hot. → `pc-sense` at 60s / low priority. → see `src/main` pc-sense wiring + roadmap Bloque 4.
- **Kokoro stuck "downloading":** HTTPS to Hugging Face fails behind antivirus MITM without truststore. → `voice/ssl_util.py` truststore + clear download state on failure. → `voice/test_ssl.py`, `test/voice-*.test.js`.
- **OmniVoice / triton missing on Windows:** Torch dynamo pulls triton. → set `TORCHDYNAMO_DISABLE` on Windows. → voice TTS runtime / release notes 0.4.1.
- **OmniVoice on low VRAM:** falling back to CPU hangs or OOMs. → fall back to Kokoro, never CPU. → `voice/tts_runtime.py`, `test/voice-tts-fallback.test.js`.
- **Reminder saved twice on "sí":** confirm path ran twice. → dedupe in the pure helper. → `test/reminders.test.js`.
- **Side chat silent speak (no short line):** side-chat turn sets `speakId=0`; `speakQueue.stop()` with no live id sends `stop_speak` id 0; the sidecar treats 0 as whatever utterance is live and cancels the short reply queued when the model answer lands. → do not call `stop()` when `fromSideChat`. → `test/side-chat-turn-speak.test.js`.
- **Voice log `RuntimeWarning: Couldn't find ffmpeg or avconv`:** OmniVoice `utils/audio.py` imports pydub (silence trim on numpy/WAV); Capri refs/moods/prompt cache are `.wav` via soundfile — no ffmpeg. Warning fires at pydub import when `ffmpeg` is absent. → `heavy._suppress_pydub_ffmpeg_missing_warning()` before `import omnivoice`. Do not bundle ffmpeg unless we add non-WAV refs.
