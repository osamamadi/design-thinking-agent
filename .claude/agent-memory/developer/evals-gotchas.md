---
name: evals-gotchas
description: How the eval scripts are wired (empathy vs phase4, dry vs real, checkpoint/resume) and the shell/vitest traps around them; never run real evals yourself
metadata:
  type: project
---

- Real evals call Gemini on a FREE tier: agents never run `npm run evals` (Empathy only, filtered with the positional `evals/empathy`) or `npm run evals:phase4` (Phase 4 stage conversations only, ~45 calls, 10 s apart). Only the Team Lead runs them. Agents prove the harness with `npm run evals:dry` (ALL eval files, scripted providers) and `npm test` (evals/**/*.test.ts run offline).
- Any new `evals/**/*.eval.ts` is picked up by every evals script unless the script has a positional file filter; give each real run its own filtered script so `npm run evals` does not silently grow.
- `npx vitest list --config vitest.evals.config.ts <filter>` shows which eval tests a script selects WITHOUT running them (safe check, no model calls).
- Phase 4 real run stops at the first `rate_limited`, saves played turns to `evals/reports/phase4-checkpoint.json` (git-ignored) and resumes with the same command by replaying them (no calls). Delete that file for a fresh run.
- Shared turn player: `evals/shared/play.ts` (`playTurns`); stage scripts in `evals/<stage>/conversations/*.json` carry their own `dry` replies (one per message).
- In Windows PowerShell, `npm run evals -- --mode dry` loses the `--`; use the dedicated `evals:dry` script. Vitest 4 rejects unknown CLI flags, so custom switches go through `--mode` or env.
- Prettier on prompt .md files folds a plain line that follows a nested sub-bullet INTO that sub-bullet; make such a line its own bullet. Bash heredocs with Hebrew + apostrophes fail to parse here: write scripts with the Write tool and run them with `python`.

**Why:** Phase 2 Step 6 (2026-11-24) and Phase 4 Step 6 (2026-11-25).
**How to apply:** before touching `evals/**`, adding eval npm scripts, or editing prompts. See [[gemini-tools-gotchas]], [[hebrew-text-guards-gotchas]].
