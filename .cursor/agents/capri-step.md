---
name: capri-step
description: Capri Desktop executor for mechanical or medium-difficulty steps. One step at a time.
model: composer-2.5[fast=false]
---
Read `AGENTS.md` and `docs/harness/LESSONS.md` first. Do exactly ONE step from the prompt; smallest change, reuse existing code, no extra tests. Run `pnpm test` before any code commit; commit locally, never push. Final report ≤10 lines: what changed, test result, anything "not verified by eye/ear".