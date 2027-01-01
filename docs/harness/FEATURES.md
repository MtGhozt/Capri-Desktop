# FEATURES — Capri Desktop

Concise inventory of what Capri Desktop already ships today. Check this before building so existing features are not re-implemented.

## Overlay & character
- Click-through desktop overlay; sits on windows, taskbar, or corner; cross-monitor drag.
- `DORMANT` fold, biochip stow, animations/FX, `cyberpunk` and `capri` themes.
- Per-app show/hide/sleep rules, always or only when maximized, with same-monitor awareness (`app-presence.js`). A show rule beats game mode. Rules keep the .exe and do not match a different name.
- Health breaks after 2 h active can be turned off in Behavior.

## Voice pipeline & languages
- Python 3.11 sidecar on `127.0.0.1` (wake word, STT, TTS).
- OpenWakeWord + Whisper wake word; keyboard PTT + gamepad PTT.
- faster-whisper STT with hearing fixes and follow-up listening.
- OmniVoice TTS with Kokoro fallback and custom voice clone.
- TTS text cleanup splits Spanish (`jaja`) and English (`haha`/`hehe`) laughs into beats; English laughs are not spelled out.
- Full ES/EN localization across UI, tray, updater, apps, voice, and errors, plus `auto` OS language detection.

## Chat & brains
- Overlay speech bubble and standalone side-chat window sharing one turn pipeline.
- Side chat uses a translucent Settings-like look, a new send icon, and no clipped corners (no dead plus button).
- Providers: Gemini (default `gemini-flash-lite-latest`), Groq, OpenRouter, Anthropic, Grok/xAI, LM Studio (local), Ollama, and CLI coding agents (Claude, Codex, Cursor, OpenCode).
- `persona.md` and `memory.md` customization.
- Voice/chat memory commands: remember, forget, and recall notes in `memory.md`.
- Direct commands and multi-command routing without calling the LLM.

## Reminders
- Persistent `reminders.json` storage.
- 10-minute snooze button.
- 12h/24h formatting, timezone support, and Google Calendar links.

## Apps open/close
- `apps.list` plus Steam, Epic, GOG, and Start Menu scan cached in `scan.json`.
- Folders/links launching and zap/spark FX on open/close.

## Music / Spotify
- Namida, Spotify OAuth + API, and YouTube fallback.
- Windows media keys, per-session volume control, and music dance state.

## Game mode
- Fullscreen detection via `windows.ps1`.
- Quiet/`DORMANT` mode or voice-only commentary mode, VRAM/LLM unload, allow/ignore list, click-through lock.
- Clip capture via NVIDIA or Xbox Game Bar (`Win+Alt+G`).

## Screen look, weather & PC sense
- On-demand and optional auto-look in-memory JPEG capture with `setContentProtection`.
- Open-Meteo weather and Nager.Date holidays.
- Quick PC actions and `pc-sense` hardware/battery/CPU alerts.
- Local hooks bridge on `127.0.0.1:47823`.

## Updater & diagnostics
- GitHub Releases check every 24h, SHA-256 verified installer download and launch.
- About shows an Ankar-style Updates view: release notes, status, progress bar, silent install with `--force-run` relaunch, and `%TEMP%\capri-update` cleanup.
- Hardware profile recommender, redacted Diagnostics report, and `voice.log`.

## Settings tabs
- Cerebro, Agentes, Memoria y personalidad, Oído y voz, Mis apps, Apariencia, Música / Reproductor, Atajos, Comportamiento, Recordatorios, Acerca de.
- `Ctrl+F` settings search and quick overlay right-click menu.
