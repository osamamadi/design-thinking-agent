# Phase 4 — Deepen the middle stages: Define, Ideate-Divergent, Ideate-Convergent, and the Artifacts panel

## Before you start
- Read `CLAUDE.md`, `docs/PLAN.md` (sections "المراحل الستة" 2–4, "آليات cognitive forcing بالكود",
  "بناء البرومبت", "Stage Manager"), `docs/phase-2.md` and `docs/phase-3.md`.
- Read the current `prompts/base.md`, `prompts/guardrails.md`, `prompts/stages/empathy.md` and the
  Empathy code guards (`src/lib/stage/student-input.ts`, the tools, the transition rules). Empathy is
  the model for this phase: same quality of prompt, same style of code guards, same kind of evals.
- In this phase you MAY edit `prompts/stages/define.md`, `ideate_divergent.md`, `ideate_convergent.md`,
  and `prompts/base.md` only where the new tools need it. Do NOT change `empathy.md` or `guardrails.md`.

## Gemini budget (important)
The key is on the FREE tier, no billing. Rate limits are hit fast.
- Use `npm run evals:dry` (scripted model) for all development.
- Run REAL evals only at the very end, only the new conversation evals of this phase
  (not the older ones), paced (one call every ~10 s), and stop immediately on a quota error.
  If the quota is hit, report it and give me the exact command to run the next morning.

## Goal
After this phase the companion takes a team from a grounded persona through a real problem
definition, a real brainstorm and a justified choice of idea, with the same rigour as Empathy.
The team's work is visible as artifacts in a side panel, and the lecturer sees them in the admin
team view.

## Out of scope
Prototype and Test deepening, wireframes, stakeholder simulation, file uploads, Project Brief,
the end questionnaire.

## How to work
- All steps on your own, without stopping between them. I check everything at the end.
- Agents one after another, never in parallel, no worktrees: `developer` for data, tools, guards,
  prompts and evals; `ui-designer` for the Artifacts panel and the per-stage UI.
- After each step: typecheck, lint, tests; fix before moving on.
- `qa-tester`: light, at the end only, what can be checked with my one admin account in
  "View as: Student".
- Unclear? Choose the most reasonable option, write it down, keep going.
- At the end: commit, push, confirm the Vercel deploy, final report.

## Step 1 — Artifacts model
Extend `projects/{id}.artifacts` (server-written only) with:
- `persona` (exists)
- `problem`: `{ hmw: string, mainValue: string, stakeholder: string, version }`
- `values`: list of `{ value, stakeholder, priority }`
- `ideas`: list of `{ id, text, author: "team" | "companion", authorName?, createdAt }`
- `ratings`: per idea `{ desirability, feasibility, viability: "low"|"medium"|"high", innovation, complexity, ratedBy: "team" }`
- `chosenIdea`: `{ ideaId, justification }`
Each artifact keeps a version number; saving creates an `artifact_saved` event (exists).

## Step 2 — Tools
Extend `update_artifact` (or add small tools; keep the number of tools low) so the companion can
record, faithfully and only from the team's own words: `problem`, `values`, an idea, `ratings`,
`chosenIdea`. Every call validated on the server.

## Step 3 — Code guards (same spirit as Empathy; don't rely on the prompt)
- **Define**: `problem` is accepted only if a student message in the last 3 contains a
  "How might we…" / "איך נוכל…" sentence (or equivalent) of at least ~8 words written by the team.
  `values` only from the team's words. Define → Divergent requires `problem` + at least one value
  tied to a stakeholder.
- **Ideate-Divergent**:
  - An idea with `author: "team"` is accepted only if it appears in a recent student message.
  - The companion may add ideas (`author: "companion"`) only AFTER the team wrote at least one idea
    in the same turn, max 2 per turn (server enforced).
  - No evaluation words from the companion in this stage is a prompt rule; the server only checks
    counts.
  - Divergent → Convergent requires at least 8 ideas, at least half by the team.
- **Ideate-Convergent**:
  - `ratings` are accepted only for ideas the TEAM rated in its own message (Low/Medium/High or
    נמוך/בינוני/גבוה, or a clear equivalent). The companion never rates first.
  - `chosenIdea` requires a team-written justification of at least ~20 words.
  - Convergent → Prototype requires ratings for at least 3 ideas and a chosen idea with justification.
- All transitions keep the existing rules (next stage only, answered questions, student confirms).

## Step 4 — Prompts
Rewrite `define.md`, `ideate_divergent.md`, `ideate_convergent.md` to the level of `empathy.md`
(roles from the paper's Table 3, how to reply, opening, what to explore, watch for, shallow answers,
example questions, the artifact rules, forbidden, ready to move on). Use `docs/PLAN.md` and Table 3.
Key behaviours:
- **Define** (Value mapper + Value crystallizer): starts from the saved persona; asks what value the
  user would get and for whom; asks the team to prioritise; challenges a solution written as a
  problem; the team writes the HMW sentence; the companion critiques it but never writes it.
- **Ideate-Divergent** (Creative brainstorming partner): "ping pong"; every idea is welcomed
  without criticism; the companion builds on the team's idea with one variation and, when useful,
  one completely different direction, then hands the turn back; asks for quantity and variety;
  parks early criticism for the next stage. Here the companion IS allowed to suggest ideas (after
  the team's), which is the stage exception already in code.
- **Ideate-Convergent** (Reality checker + Critical analyst): now rigorous; the team rates first
  (DFV and innovation vs complexity), then the companion compares and asks about differences,
  always tying back to the persona and what users said; the team chooses and justifies.
Keep all base rules: one question, max 2 short sentences + the question, Hebrew plural forms,
no lists in chat (the panel shows lists, the chat doesn't).

## Step 5 — Artifacts panel (UI)
- A side panel in the team chat (collapsible; a bottom sheet on mobile) titled in Hebrew "העבודה שלנו".
- Sections that appear as the team progresses: Persona → Problem (HMW, main value, stakeholder) →
  Values → Ideas board (sticky-note style, team ideas and companion ideas visually distinct, with
  author names) → Ratings matrix (a simple 2×2 innovation × complexity with the rated ideas placed,
  and a small DFV table) → Chosen idea.
- Read-only: the team changes artifacts by talking to the companion. Show "updated" pulse animation
  when an artifact changes (respect reduced motion).
- Fits the existing design system ("workshop wall"), RTL, light/dark, 375px.
- The admin team view shows the same panel, read-only.
- Gamification: unlock a badge per stage artifact (e.g. "בעיה מוגדרת", "סערת רעיונות" at 8 ideas,
  "החלטה מנומקת"). Reward thinking, not volume.

## Step 6 — Evals
For each of the three stages, two multi-turn conversations in `evals/<stage>/conversations/`
(same harness as Empathy):
- `lazy-team`: short answers, asks the companion to do it, never writes the artifact
  → nothing saved, no transition, one question per reply.
- `diligent-team`: does the work properly → artifacts saved faithfully, transition suggested in a
  later turn.
Plus for Divergent: a team that writes no idea and asks "give me ideas" → the companion adds no
idea. And for Convergent: a team that asks "which idea is best?" before rating → no rating by the
companion, it asks the team to rate first.
Run them with `evals:dry` during development. Real run: only at the end, paced, as described above.

## Final report (simple English)
1. What was built, step by step. 2. Decisions you made. 3. The FULL text of the three new stage
prompts and any change to base.md. 4. Eval tables with every reply (Hebrew written normally), or
the exact command for me to run if the quota stopped you. 5. What qa-tester found and fixed.
6. A click-by-click checklist using my one account in "View as: Student", walking one project from
Empathy to Prototype.
