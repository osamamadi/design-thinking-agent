---
name: prototype-test-tools-gotchas
description: How the Prototype/Test companion tools are gated (declared globally, gated in code), the "earlier turn" rules, and how the Prototype/Test dry evals are judged
metadata:
  type: project
---

- `render_wireframe` and `simulate_stakeholder` are in TOOL_DECLARATIONS for EVERY stage because `src/app/api/chat/turn.ts` was not Track B's to edit. The stage gate lives in `src/lib/stage/prototype-guards.ts`.
- Companion tools are judged against artifacts saved BEFORE the turn: the plan from an earlier turn before the first render; in Test, a render needs an accepted/modified decision from an earlier turn that is newer than the latest wireframe. Dry scripts must put these in separate turns.
- Brief stakeholders are read inside the turn transaction only when a simulate or test_feedback call is present (`needsBrief` in turns.ts).
- Prototype/Test evals reuse the Phase 4 harness with `judge: judgeMustStage` (`evals/prototype-test/checks.ts`). Faithfulness checks only what was saved DURING the run, never the start state (the start plan is not in the team's messages).
- The Phase 4 report header says "Phase 4" and its state line lists ideas/ratings even for Prototype/Test; cosmetic.

**Why:** design decisions of MUST-list Track B (2026-12-07), so a later phase does not "fix" the global declaration or the earlier-turn rules by accident.
**How to apply:** when changing tools, the chat turn, or adding Prototype/Test eval scripts. See [[evals-gotchas]].
