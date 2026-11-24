---
name: evals-gotchas
description: How `npm run evals` is wired and the shell/vitest traps around passing a dry flag; never run real evals yourself
metadata:
  type: project
---

- `npm run evals` calls real Gemini (exactly 8 calls). The user's budget is strict: agents never run it; only the Team Lead does, once. Agents prove the harness with `npm run evals:dry` (scripted provider) or `npm test` (harness.test.ts runs all scenarios offline).
- In Windows PowerShell, `npm run evals -- --mode dry` loses the `--` (npm.ps1), so npm eats `--mode` and vitest gets `dry` as a file filter. Use the dedicated `evals:dry` script.
- Vitest 4 CLI rejects unknown flags (`--dry` -> CACError) before loading the config, so custom flags must go through `--mode` or env.
- `.env.local` is read in `vitest.evals.config.ts` via `loadEnv` from `vite` (transitive dep, hoisted); only GEMINI_API_KEY/GEMINI_MODEL are passed to `test.env`.

**Why:** found while building Phase 2 Step 6 (2026-11-24).
**How to apply:** before touching `evals/**` or adding npm scripts that take flags. See [[gemini-tools-gotchas]].
