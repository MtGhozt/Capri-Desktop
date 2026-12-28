# AGENTS.md — Capri Desktop

Capri, desktop companion (Project Capricorn / Edgerunners). Personal project of Matias; public releases at `MtGhozt/Capri-Desktop` (current version: see `package.json`).

## Stack & scope
- Electron + JS (CommonJS main, ESM renderer). **Windows-only.** Package manager: **pnpm**.
- Python 3.11 voice sidecar in `voice/` (wake word, STT, TTS: OmniVoice with Kokoro fallback), talks to Electron over `127.0.0.1`.
- LLM: Gemini (default) or any OpenAI-compatible endpoint (LM Studio local).
- Architecture: `docs/ARCHITECTURE.md`. Plans/status: `docs/roadmap.md`. Do not duplicate them here.

## Before starting
1. Read this file, `docs/harness/LESSONS.md`, `docs/harness/TESTING.md`.
2. Skim `docs/harness/FEATURES.md` so you do not rebuild what already ships.
3. Skim `docs/harness/BUGS.md` — if a symptom matches, start from that fix.
4. Skim `docs/ARCHITECTURE.md` for the modules you will touch.
5. `git status` and `git log --oneline -10`.

## Hard rules
- Windows-only; no cross-platform shims.
- Never copy/merge code from mochiiwuff 0.4.4+ (PolyForm Noncommercial: ideas only). Keep `LICENSE`, `docs/THIRD_PARTY.md`, `CREDITS.md`.
- Keep the Gemini default model at `gemini-flash-lite-latest`.
- No game character control, input injection, or memory reading.
- Never read browser/app secrets (cookies, tokens, password stores).
- UTF-8 without BOM for every file; see `docs/harness/LESSONS.md` for PowerShell pitfalls.
- Never claim Electron UI/voice/audio works unless verified; otherwise say "not verified by eye/ear".
- Local commits only (Conventional Commits, English). Never push, never rewrite history.
- Servers bind to `127.0.0.1` only. No telemetry.

## Token budget
- Orchestrate multi-step prompts with pinned subagents: `capri-step` (mechanical/medium), `capri-hard` (hard/tricky).
- Read narrow: `rg` and line ranges, not whole files.
- No extra unrequested tests. Reports ≤10 lines.

## Gate (every code commit)
`pnpm test` green before every code commit; guard tests — see `docs/harness/TESTING.md`.

## TDD loop
- **Bug:** write a failing `node:test` first, watch it fail, fix with the smallest change, run `pnpm test`.
- **Feature:** parsing/state/decision logic in pure functions, tested; keep Electron/IPC/DOM wiring thin.
- Anything needing real Electron/Windows/audio/GPU: report "not verified by eye/ear".

## After every task
- Add a line to `docs/harness/LESSONS.md` only for real mistakes that cost time.
- Update `docs/ARCHITECTURE.md` or `docs/roadmap.md` if you changed what they describe.