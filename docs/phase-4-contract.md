# Phase 4 contract (Team Lead -> developer, ui-designer)

Spec: `docs/phase-4.md` (Steps 1-6). Rules: `CLAUDE.md`, `AGENTS.md` (Next.js 16: read `node_modules/next/dist/docs/`
before using any Next API), `docs/phase-2-contract.md`, `docs/phase-3-contract.md`. All UI strings in `src/i18n/he.ts`.
No new dependencies. Agents run ONE AT A TIME on master, no worktrees, do NOT commit or push (the Team Lead does).
Gemini budget: the key is FREE tier. Agents NEVER run `npm run evals` or call real Gemini; use `npm run evals:dry`.

## Run order

| #   | Agent       | Scope                                                                                                      |
| --- | ----------- | ---------------------------------------------------------------------------------------------------------- |
| A   | developer   | Steps 1-3: artifact types + converters, tool declarations + validation, code guards, transition rules, prompt state block, events, admin views carry artifacts, badge RULES, tests |
| B   | developer   | Steps 4 + 6: rewrite `define.md`, `ideate_divergent.md`, `ideate_convergent.md` (+ `base.md` only where needed), eval conversations + checks, dry run |
| C   | ui-designer | Step 5: Artifacts panel (chat + admin team view, read-only), per-stage UI touches, badge visuals/strings, `/dev` showcase with mock data |
| D   | Team Lead   | Real evals (paced, only the NEW conversations), QA (light), commit, push, deploy check, report             |

Timeline: A -> B -> C strictly in sequence (B needs A's tools/guards; C needs A's types). Nothing runs in parallel.

## Artifact types (the Team Lead adds these to `src/lib/types.ts`; do not rename; extend only if needed and say so)

```ts
export type Level = "low" | "medium" | "high";

interface Versioned { updatedAt: number; version: number }   // version: 1 on first save, +1 per save

export interface PersonaArtifact extends Versioned { content: string }           // exists
export interface ProblemArtifact extends Versioned { hmw: string; mainValue: string; stakeholder: string }
export interface ValueItem { value: string; stakeholder: string; priority: number }  // priority 1 = most important
export interface ValuesArtifact extends Versioned { items: ValueItem[] }
export interface IdeaItem {
  id: string;                         // server generated, stable (e.g. "i1", "i2", ...)
  text: string;
  author: "team" | "companion";
  authorName?: string;                // first name of the student who wrote it (team ideas)
  createdAt: number;
}
export interface IdeasArtifact extends Versioned { items: IdeaItem[] }
export interface IdeaRating {
  ideaId: string;
  desirability: Level; feasibility: Level; viability: Level;
  innovation: Level; complexity: Level;
  ratedBy: "team";
}
export interface RatingsArtifact extends Versioned { items: IdeaRating[] }       // one entry per idea; re-rating replaces it
export interface ChosenIdeaArtifact extends Versioned { ideaId: string; justification: string }

export interface Artifacts {
  persona?: PersonaArtifact;
  problem?: ProblemArtifact;
  values?: ValuesArtifact;
  ideas?: IdeasArtifact;
  ratings?: RatingsArtifact;
  chosenIdea?: ChosenIdeaArtifact;
}
```

Server-written only (Admin SDK); Firestore rules unchanged (team members already read the project doc). Each save bumps
that artifact's `version` and writes the existing `artifact_saved` event with `data: { type, version }` where `type` is
one of `persona | problem | values | ideas | ratings | chosenIdea`.

## Tools (keep the count low: extend `update_artifact`)

`update_artifact` gets `type` enum `persona | problem | values | idea | ratings | chosen_idea` and these args
(server validates every call; invalid -> dropped with a reason in the log, as today):

| type | args | meaning |
| --- | --- | --- |
| persona | `content` | as today |
| problem | `hmw`, `mainValue`, `stakeholder` | the team's own HMW sentence and its main value/stakeholder |
| values | `items: [{value, stakeholder, priority}]` | full list replaces the old one (max 12) |
| idea | `text`, `author: "team"\|"companion"`, `authorName?` | ADDS one idea (never replaces) |
| ratings | `ideaId`, `desirability`, `feasibility`, `viability`, `innovation`, `complexity` | upserts that idea's rating |
| chosen_idea | `ideaId`, `justification` | team's choice and its justification |

If the Gemini function-declaration format cannot express the nested `items` array, use flat alternatives
(e.g. `values` as a JSON-free repeated `value1/stakeholder1/...` or one call per value) and document the choice here.

## Guards (pure functions next to `student-input.ts`, unit-tested; same style as Empathy: never rely on the prompt)

"Student message in the last N" = the last N student messages of the project (oldest first, current last), only
`isOwnWords` text (not a shortcut request, not pasted).

- **problem**: a student message in the last 3 contains an HMW sentence ("How might we..." / "איך נוכל..." / "כיצד נוכל..." /
  "איך אפשר..." / Arabic "كيف يمكننا") of >= 8 words, written by the team. `hmw` must be (a faithful match of) that sentence.
- **values**: each `value` must appear (or be a clear paraphrase checked by word overlap) in recent student messages; the
  stakeholder must be non-empty. Never from companion text.
- **idea, author "team"**: the idea text must appear in one of the last 3 student messages (normalised word-overlap check,
  tolerate small rewording). `authorName` is taken from that message's author, not from the model.
- **idea, author "companion"**: allowed only in `ideate_divergent`, only if the team added >= 1 idea in the same turn
  (i.e. in this request's student message / same turn), max 2 companion ideas per turn. Server enforced.
- **ratings**: accepted only for an idea that exists AND for which the team stated Low/Medium/High (or נמוך/בינוני/גבוה,
  or a clear equivalent such as "גבוה מאוד" -> high) in its own recent message. An ambiguous statement ("בינוני-נמוך") is
  rejected, not guessed. The companion never rates first: no ratings call is accepted if no recent student message
  contains a level word. Only the levels the team stated are saved; the model cannot upgrade or invent them.
- **chosen_idea**: `ideaId` exists; `justification` must come from a recent student message of >= 20 words.
- **Transitions** (add to `transitions.ts`, keep all existing rules: next stage only, `MIN_QUESTIONS_TO_ADVANCE`, student confirms):
  - define -> ideate_divergent: `problem` saved AND `values` has >= 1 item with a stakeholder.
  - ideate_divergent -> ideate_convergent: `ideas.items.length >= 8` AND team ideas >= half.
  - ideate_convergent -> prototype: `ratings.items.length >= 3` AND `chosenIdea` saved with justification.
- Shortcut requests (`flag_shortcut_request`) keep working; extend the `kind` enum only if needed.
- Stage must match: `problem`/`values` only in `define`; `idea` only in `ideate_divergent`; `ratings`/`chosen_idea` only in
  `ideate_convergent` (persona stays `empathy`). Going back and editing earlier artifacts is not required.

## Prompt state block / agent context (developer A)

`src/lib/prompt/state.ts` tells the model what is saved so far (persona, problem, values, ideas count by author, ratings
count, chosen idea) and whether transition conditions are met, in the same style as for the persona. The ideas list is
shown to the model with ids (so ratings can reference them).

## Gamification (developer A logic, ui-designer C visuals)

Badges reward thinking, not volume: `problem_defined` ("בעיה מוגדרת", problem saved), `idea_storm` ("סערת רעיונות", >= 8 ideas
with >= half by the team), `reasoned_decision` ("החלטה מנומקת", chosen idea with justification). Follow the existing pattern
in `src/lib/gamification/rules.ts` + `badges.ts`. Per user vs per project: follow how existing badges are awarded.

## Admin

`src/lib/admin/views.ts` team view includes all artifacts (read-only). Export CSV: add nothing in this phase except that
`artifact_saved` events keep their `type` (now the new types).

## File ownership

- developer A: `src/lib/types.ts` (Team Lead pre-edits; extend only if needed), `src/lib/agent/*`, `src/lib/stage/*`,
  `src/lib/prompt/*`, `src/lib/data/*`, `src/lib/admin/views.ts`, `src/lib/gamification/rules.ts`, tests.
- developer B: `prompts/stages/define.md`, `ideate_divergent.md`, `ideate_convergent.md`, `prompts/base.md` (only where the
  new tools need it), `evals/**`, `package.json` scripts only if the existing pattern needs a new entry (no new deps).
  Do NOT touch `empathy.md` or `guardrails.md`.
- ui-designer C: `src/components/**`, `src/app/**` UI, `src/app/dev/**` showcase, `src/i18n/he.ts`, `src/lib/gamification/badges.ts` visuals.
  Panel components go in `src/components/artifacts/`. Read-only; consumes `Artifacts` from the existing project hook.

If an agent needs to change the contract it stops and reports to the Team Lead.

## UI (Step 5 summary for ui-designer C)

Panel "העבודה שלנו": collapsible side panel in the team chat (bottom sheet on mobile <= 640px); sections appear as artifacts
exist: Persona -> Problem (HMW, main value, stakeholder) -> Values (ordered by priority) -> Ideas board (sticky notes; team vs
companion visually distinct by more than colour, author names) -> Ratings (2x2 innovation x complexity with rated ideas placed
+ small DFV table) -> Chosen idea (+ justification). "Updated" pulse when an artifact version changes (respect
`prefers-reduced-motion`). Loading, Empty, Error states. RTL (logical CSS), light/dark, 375px. The admin team view renders the
same components read-only. Lists live in the panel; the chat stays list-free.

## Developer A: implementation notes and deviations (read before B and C)

- **Tool schema (deviation).** The provider-neutral `ToolDeclaration` (`src/lib/gemini/types.ts`) only has flat STRING
  parameters, so `update_artifact` (still ONE tool, `required: ["type"]`) declares all arguments flat:
  `content | hmw, mainValue, stakeholder | value, stakeholder, priority | text, author | ideaId, desirability, feasibility,
  viability, innovation, complexity | ideaId, justification`. **`values` is saved ONE value per call** (`value`,
  `stakeholder`, `priority` as a string "1".."12"); a call with the same value text (normalised) replaces that value
  (re-prioritising), the list is kept sorted by priority, max 12 priorities. The idea call ignores any `authorName` the
  model sends. Code: `src/lib/agent/artifact-tool.ts`.
- **Stage ids** are the real `StageId`s: `ideate-divergent`, `ideate-convergent` (hyphens). Persona is now also gated to
  `empathy`.
- **Versions / events.** Persona bumps per accepted call (unchanged). Every other artifact bumps ONCE per turn however many
  of its calls were accepted; one `artifact_saved` event per artifact type per reply, `data: { type, version }` with
  `type` in `persona | problem | values | ideas | ratings | chosenIdea`; event id `artifact_saved-<replyId>` for persona
  (unchanged) and `artifact_saved-<type>-<replyId>` for the others.
- **Guards** (`src/lib/stage/{text-match,define-guards,ideate-guards,levels,convergent-guards}.ts`). "Appears in a message"
  = >= 70% of the content words are in ONE student message, after lowercasing, Hebrew final letters, one/two-letter
  prefixes (ו ה ב ל מ ש כ, Arabic و ب ل ف ك ال) and small endings. Windows: problem/ideas/ratings/justification last 3
  student messages, values and the problem's `mainValue` last 6; only own words (not shortcut, not pasted).
  - problem: HMW openers `איך/כיצד נוכל|אפשר|ניתן|נצליח|אנחנו יכולים`, `how might/can/could we`, `كيف يمكننا|نستطيع|بإمكاننا`;
    sentence >= 8 words; saved `hmw` must keep >= 70% of the sentence and add almost nothing (>= 80% of its words in it);
    `mainValue` must come from the students too.
  - idea: >= 2 words, no near-duplicate, board max 40. Companion ideas count only if a TEAM idea from the CURRENT
    student message was accepted in the same reply (call order does not matter), max 2.
  - ratings: the team must name the idea in the sentence (id `i3`, `רעיון 3` / `idea 3`, or the idea's words; a sentence
    naming no idea continues the previous one) and state a level per criterion next to the criterion word
    (`רצויות/ישימות/כדאיות/חדשנות/מורכבות`, `desirability/feasibility/viability/innovation/complexity`, Arabic
    equivalents). ALL FIVE criteria are required (stated now in the last 3 messages, or already in that idea's saved
    rating); any level the model sends that differs from the team's rejects the whole call. Ranges (`בינוני-נמוך`,
    `low to medium`) and negations (`לא גבוה`) are ambiguous -> rejected. `גבוה מאוד` -> high.
    **B: the convergent prompt must ask the team to rate all five criteria for an idea, naming the idea.**
  - chosen_idea: idea exists; the justification comes from one student message of >= 20 words (>= 80% of its words in
    that message) and is itself >= 12 words.
- **Prompt state block** (`src/lib/prompt/state.ts`, `artifacts-block.ts`): saved artifacts (persona block as before, then
  a `<<<WORK ... WORK>>>` block with problem, values, ideas `- i1 (team, Dana): ...`, ratings, chosen idea), per-stage
  facts (HMW written yes/no; ideas count by author and the 2-per-turn rule; rated N of M, levels stated yes/no) and
  `Still missing: ...` when the stage's artifacts are not there.
- **Badges** (per user, like the existing ones; ids follow the existing kebab-case): `problem-defined`, `idea-storm`,
  `reasoned-decision` added to `BADGE_IDS`; `empathy-explorer` now unlocks with persona + recorded source. Artifact badges
  unlock for each member on their next turn once the project has the artifact. Placeholder entries were added to
  `src/components/gamification/badges.ts` and `he.ts` (`badges.*`) so the app compiles; C refines the visuals.
- **Outside the listed files:** `src/lib/chat/turn.ts` now passes the recent student messages WITH author names
  (needed for `authorName` of team ideas).
