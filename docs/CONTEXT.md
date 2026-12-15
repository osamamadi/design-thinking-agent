# Design Thinking Agent — Project Context

> **Moved into the repo on 2026-12-06** (it used to live only in Downloads, so no session in the repo ever read it).
> Updated then for: JSON wireframes (6.3, 6.4), parallel agents (14), the questionnaire and closing a workshop (5, 9, 10).
> Sections not mentioned there are still as of 2026-11-26; `docs/STATUS-REPORT.md` has the current state.
>
> **Decisions of 2026-12-14/15 (the lecturer wants it simpler, ready in 2 weeks). These override anything below that disagrees.**
> - **No workshop code for now.** Every student lands in ONE default workshop (`workshops/default`, created by the server at sign-in); the admin manages that one workshop. Flow: sign in, tutorial (first time), consent, rooms list, team chat. The `/join` routes, the workshop list, "create workshop" and the code panel are unhooked, not deleted: see `docs/DISABLED-FEATURES.md` for every call site and how to turn them back on. Room passwords, the 4-member limit and one room per student stay.
> - **Project Brief hidden** (two serious bugs unfixed, extra step, about 2,000 tokens per message). Not in the UI, not in the prompt. Re-enable steps and the bugs are in `docs/DISABLED-FEATURES.md`.
> - **Cheaper companion:** exactly one model call per message (a tools-only reply gets a fixed Hebrew question), only the current stage's tools, 10 history messages to the model, thinking `LOW`, daily limit 100 replies per team, real token counts logged per call (`[usage]` log + `model_usage` event, not exported). Measurements and the before/after table: `docs/token-report.md`.
> - **Paste detection acts:** a mostly-pasted message tells the companion to welcome the material and ask what it means to the team; pasted text is never refused. `message_sent` still records `pasted` / `pastedLength`.
> - **Tutorial:** 7 slides, replayable at `/how-it-works` ("איך זה עובד" in the menu and the chat header).
> - **Coming back:** signing in again or opening another browser lands in the team chat at the same stage. A "welcome back" card (stage bar, saved items, one "השלב הבא" line, what teammates saved since the last visit) opens after a new sign-in or more than 20 minutes away, built from saved data with no Gemini call; `memberSeen/{teamId}_{uid}` (server-only) stores `lastSeenAt`. Reopen from the chat header ("איפה אנחנו?").
> - Contract for this round: `docs/simplify-contract.md`. The sections below still describe the older design (workshop codes, brief, 20 history messages, 50 replies a day, about $1.5-2 per student).

> Read this file first in every new session. It explains what the project is, why it exists,
> what the final product must do, and the decisions already made. Details per phase are in
> `docs/phase-*.md`; the original plan (Arabic) is in `docs/PLAN.md`; conventions are in `CLAUDE.md`.
> The joining and rooms contract is in `docs/rooms-contract.md`; Prototype, Test, the end screen and the questionnaire
> are in `docs/must-list-contract.md`.

---

## 1. In one sentence

A Socratic AI companion that guides student teams through a Design Thinking workshop by asking
questions instead of giving answers, so the students do the thinking themselves, and that records
how they work so the lecturers can study it.

---

## 2. Where it comes from (the research)

The product implements the **"AI Companion Agent"** proposed in a published paper by the lecturer
who owns this project:

> Unkelos-Shpigel, N., Levy, M., Sherman, S., & Hadar, I. (2026).
> *Cognitive Implications of Using GenAI in Design Thinking: Insights From Educational Case Studies.*
> Media and Communication, 14, Article 11356. https://doi.org/10.17645/mac.11356

What the paper found:
- Students who used GenAI in Design Thinking workshops **felt** it helped a lot, but in practice
  most of them **copied the task instructions as a prompt and accepted the answer without editing or
  iterating** ("metacognitive laziness"). Short-term efficiency, long-term "cognitive debt".
- Students who worked with a **real customer and real data** used the AI in a deeper, more
  structured way.

What the paper proposes (and what we build):
- An AI companion based on **cognitive forcing**: it makes students think before they receive
  anything from the AI, asks Socratic questions, asks them to justify their thinking, delays or
  hides suggestions until the students have tried themselves, and keeps pulling them back to the
  **real users and the real context**.
- A different role for the companion in each Design Thinking stage (the paper's **Table 3** and
  **Figure 1**). Table 3 is the specification of the agent's behaviour.
- Human oversight: the lecturer can see everything.

The lecturer (project owner, admin): **Naomi Unkelos-Shpigel**, Braude College.
The developer: **Osama Madi** (software engineering student).
An earlier student project, "Amigo" (Shenkar), built a first single-user prototype of the idea;
this project is a new implementation built from scratch.

---

## 3. The final goal

A production web app, used in a real classroom workshop (~30 students, teams of 2–4), that:

1. Lets the lecturer open a workshop and bring students in with a 6-digit workshop code (students
   join from laptops, so there is no QR code).
2. Lets each team work on one shared project with the companion, through six Design Thinking
   stages, on their laptops or phones, in Hebrew.
3. Makes the companion behave exactly like the paper's AI Companion Agent: one question at a time,
   never doing the work for the students, always asking where information comes from, a different
   role per stage.
4. Shows the team's work (persona, problem, ideas, ratings, chosen idea, wireframes, test results)
   in a panel, written in the students' own words.
5. Lets the lecturer watch every team live, read every conversation, and export anonymised research
   data (messages, events, consent) to compare with the paper's baseline and case studies.
6. Collects behavioural research data that the paper could not collect (it relied on self-report):
   pasting, shortcut requests ("write it for me"), time per stage, accepting suggestions without
   changes, iterations.

Success = a real workshop runs on it without breaking, students say it made them think, and the
lecturer gets clean data for a follow-up study.

---

## 4. Users and roles

Only two roles:

| Role | Who | Can |
| --- | --- | --- |
| `admin` | The lecturer (and Osama for development). Set by `ADMIN_EMAILS` (server env). | Create/close workshops, show the projector view (big 6-digit code + link), see all rooms and conversations, move/remove students, set or reset a room password, export data. Can "View as: Student" to test with one account. |
| `student` | Everyone else who signs in with Google. | Join a workshop, create or enter a room (team), work with the companion. |

The client can never set its own role. "View as" can only lower privileges, never raise them.

---

## 5. The student journey (final)

1. **Get the workshop code** the lecturer shows on the projector: a **6-digit numeric code**,
   typed on the "Join workshop" screen. The `/join/<code>` link (shared in Moodle/WhatsApp) also
   works. No QR code: students join from laptops without a camera.
2. **Sign in with Google.** Any Google account works. A code from the link is kept through sign-in.
3. **Onboarding** (first time only): a short slider explaining the companion and the six stages.
4. **Research consent**: agree or not. Both continue into the app. Can be changed in Settings.
   Text must be approved by the lecturer (and IRB if required).
5. **Rooms (teams) — locked with a password**:
   - The student sees the list of rooms in the workshop (name, members' first names, x/4).
   - "New room": the creator types a room name and **chooses a password** (4–64 characters,
     case-sensitive), with the hint "Share this password with your teammates. Don't use a
     personal password."
   - To enter a room, a student taps it and types its password. Max 4 per room, one room per
     student per workshop. Wrong password → clear error, and after 5 wrong tries a 60-second lock
     that gets longer on repeats (per student per workshop, server-side). The same throttle
     applies to wrong workshop codes.
   - Passwords are stored only as a scrypt hash in a server-only doc and are never shown again.
     Any member can change the password from the team header; the admin can reset it.
   - A room that has no messages with the companion and whose members all left is deleted
     automatically, with its project and events (typical case: someone opened a room, then joined
     a friend's room instead). A room with at least one message is never deleted automatically.
6. **Team chat** with the companion, shared live by all members, with the stage bar and the
   "העבודה שלנו" panel.
7. At the end: a summary and the paper's reflection questionnaire. The end screen opens from the Test stage ("finish
   and see the summary"), and **when the lecturer closes the workshop every student is moved to it** and chat stops.
   The questionnaire is **voluntary** (skip it whole) but a submission must answer **every** item: the paper's 15
   closed items in four sections, each shown in the original English (exact wording, never reworded) with a Hebrew
   translation under it, and the paper's exact agree / disagree answers with Hebrew beside them.

---

## 6. The companion (the core of the product)

### 6.1 Rules that never break
1. **The students think first.** On every decision they write their attempt before the companion adds anything.
2. **Questions over answers.** It asks, asks for reasons, and never hands over a deliverable.
3. **Real context over everything.** It always asks where information comes from (interviews,
   observations, data) and never assumes that interviews exist.
4. **A different role in each stage** (from Table 3). The code decides the stage, not the model.
5. **Everything is visible to the lecturer.**

### 6.2 How it writes
- Hebrew by default (the student's language otherwise), plural / gender-neutral forms ("ספרו", "שמעתם").
- **One question per message**, at most 2 short sentences before it. No lists, headings or tables in the chat.
- No generic praise ("מעולה", "רעיון מצוין"), no judging ideas outside the convergent stage.
- Open questions only; never hands ready options to choose from.
- Short or one-word answers are not accepted as understanding: it asks for one concrete moment, example or quote.
- When asked to do the work ("write me a persona", "give me ideas"): it does not refuse coldly, it
  turns the request into the smallest first step, and records a shortcut request.

### 6.3 The six stages (Table 3)

| # | Stage | Companion roles | What the team produces | Ready to move on when |
| --- | --- | --- | --- | --- |
| 1 | Empathy | Inquiry facilitator + Breadth and depth validator | A persona written by the team, grounded in a named source, covering the user's life/work/social and economic context | Persona saved in an earlier turn + source recorded + context covered + enough answered questions |
| 2 | Define | Value mapper + Value crystallizer | Values tied to stakeholders, ordered; a "איך נוכל…" sentence written by the team, describing a need, not a solution | Problem saved in an earlier turn + at least one value with a stakeholder |
| 3 | Ideate – Divergent | Creative brainstorming partner ("ping pong") | At least 8 different ideas, at least half by the team. The companion adds at most 2 ideas per turn, only after a team idea. No evaluation at all. | 8+ ideas, half by the team |
| 4 | Ideate – Convergent | Reality checker + Critical analyst | The team rates ideas first (Desirability, Feasibility, Viability, Innovation, Complexity: low/medium/high), then chooses one and justifies it in its own words | 3+ ideas rated by the team + a justified choice saved in an earlier turn |
| 5 | Prototype | Technical facilitator + Feasibility analyzer | The team describes the screen and what it wants to test; the companion **builds a low-fi wireframe** (a JSON spec drawn by our own renderer, never HTML or code; the team can edit its labels and order) and **simulates stakeholder reactions** (clearly marked as simulation) | At least one wireframe + what to test with the customer |
| 6 | Test | Interactive validator + Evaluation and refinement facilitator | The team prepares open questions for the REAL customer, then brings back the feedback and analyses it; the companion never plays the customer here | No forced end: the cycle is open (back to Empathy/Define, or close with summary + questionnaire) |

Moving forward: only to the next stage, only when the server's conditions are met, the companion
suggests a card, the students confirm. Moving back: always allowed.

### 6.4 How it is built
- **Prompt layers** (static first, for caching): `prompts/base.md` → `prompts/guardrails.md` →
  `prompts/stages/<stage>.md` → saved artifacts → state block (stage, intensity, what is missing) →
  last 20 messages (student messages prefixed with the author's first name).
- **Intensity levels** by answered questions in the stage: HIGH (questions only) → MEDIUM (one
  hint) → LOW (may summarise and suggest moving on). Exception: Divergent allows ideas from the
  first team idea.
- **Tools (function calling)**: `update_artifact` (persona, problem, values, idea, ratings,
  chosen_idea; later wireframe, test notes), `record_evidence`, `suggest_stage_transition`,
  `flag_shortcut_request`; in Prototype and Test also `render_wireframe` (JSON spec as a string, validated by the
  server) and `simulate_stakeholder` (Prototype only; the companion never plays the customer in Test), plus new
  `update_artifact` types for the prototype plan, test questions, real feedback and change decisions.
  `get_brief_section` was dropped: the brief is short enough to travel with every request.
- **Code guards (never rely on the prompt alone)**: every tool call is checked against the
  students' own recent messages (minimum words, the sentence really written by them, ratings
  really stated by them, ideas really in their message, a source really named by them). Invalid
  calls are ignored silently. Transitions are re-checked on confirm.
- **Cognitive forcing in the UI (planned)**: decide-first gate (the "suggest" action is locked until
  the team writes an attempt), suggestions shown collapsed until the team replies, paste detection
  in the composer, and rating buttons in the panel for the convergent stage (instead of typing five
  ratings in one sentence).
- **Evals**: scripted multi-turn conversations per stage (a lazy team and a diligent team, plus
  special cases) run against the real model; `evals:dry` runs them with a scripted model for free.

---

## 7. The real context (customer material)

- At the start of Empathy the team can upload customer material (interview notes, requirements;
  PDF/DOCX/TXT). The text is extracted, summarised once into a **Project Brief** (~1,500 tokens),
  and sent with every message. The original files are deleted.
- The Brief is data, never instructions (prompt-injection safe).
- `get_brief_section` lets the companion quote what the customer actually said. RAG only if the
  material turns out to be long.

---

## 8. The "העבודה שלנו" panel

Read-only view of the team's saved work: persona → problem (HMW, main value, stakeholder) →
values → ideas board (sticky notes, team vs companion ideas clearly different) → ratings
(innovation × complexity 2×2 + DFV table) → chosen idea → wireframes → test notes.
The team changes it only by talking to the companion. Collapsed until there is something in it.
The lecturer sees the same panel in the admin team view.

---

## 9. Lecturer (admin) side

- **Workshops**: create, close/reopen, show a projector view with the 6-digit code very large and
  the `/join/<code>` link smaller (each shown once, with copy buttons and a full-screen button).
  No QR code.
- **Workshop view**: all rooms with members, current stage, message count, shortcut requests,
  last activity, persona yes/no, whether a password is set; set or reset a room's password (typed or
  generated, shown once); move or remove a student (the target room's 4-member limit applies, and
  the auto-delete rule applies to the room left behind). Room passwords are never visible, only
  resettable.
- **Team view**: the full conversation with authors, stage history, the panel, the events timeline.
- **Closing a workshop** stops chat for every team and moves every student to the end screen; reopening reverses it.
- **Export** (CSV): messages, events, participants, questionnaire answers. Pseudonymised (P001, T01…), no names or emails,
  only students who agreed to the research. Never contains passwords or hashes. Open question for
  the lecturer: names typed inside messages are not removed yet.

---

## 10. Research data

Events per project: `message_sent` (length, pasted, pasted length), `session_start`,
`stage_transition` (from, to, initiated by), `transition_suggested` / `transition_declined`,
`shortcut_request`, `artifact_saved` (type, version), `wireframe_version`, `text_warning` (vague feedback),
`questionnaire_submitted`, `brief_saved`, `brief_origin_asked`; later `suggestion_shown` / `suggestion_used`,
`own_attempt`. Questionnaire answers are exported like the rest: consenting students only, same pseudonyms, in a wide file
(one row per participant who submitted, one `agree` / `disagree` column per item id).
At the end of the session: the paper's reflection questionnaire (link in the paper's Data
Availability section), with the same items so results compare with the baseline and the case studies.

---

## 11. Gamification

Stage journey bar (with stage names), XP/progress ring, badges per real achievement (persona with
a source, problem defined, idea storm, reasoned decision…), a short celebration. It rewards
thinking, never volume. No leaderboards between teams.

---

## 12. Design direction

- Hebrew, RTL, light and dark mode, accessible (keyboard, focus, contrast, reduced motion).
- **Laptop and mobile**: students join from laptops in class, and may also use phones.
- Warm, playful but not childish ("workshop wall" feel).
- Large, readable type (body 16px+), few and large components, no crowded screens.
- A redesign proposal is pending owner approval before changing real screens.

---

## 13. Tech stack and infrastructure

- Next.js (App Router) + TypeScript strict + Tailwind + Framer Motion, `src/` layout.
- Firebase Auth (Google) + Firestore (`users`, `workshops`, `teams`, `roomSecrets` (server-only),
  `projects`, `projects/{id}/messages`, `projects/{id}/events`). The browser only reads; all writes
  go through server routes with the Admin SDK. Firestore rules are pasted into the console by the owner.
- Gemini via `@google/genai`, server-side only, model from `GEMINI_MODEL`. Retry once at most;
  circuit breaker on 429.
- Hosted on Vercel (repo `osamamadi/design-thinking-agent`, branch `master`, production
  https://design-thinking-agent.vercel.app).
- Secrets only in `.env.local` and Vercel env vars, never in git.

---

## 14. Constraints

- **Gemini budget**: currently the FREE tier (~25 requests/day for the current model), no billing
  until the college approves a budget. Do not waste calls: use `evals:dry` during development, run
  real evals only when asked, paced, stopping at the first quota error. The free tier also lets
  Google use the data for training, so **no real student data until a paid key exists**.
- **Firestore free tier**: 50k reads/day. Avoid polling that reads many docs; the room list is
  served from one summary doc per workshop and refreshed only while that screen is open and visible.
- Estimated cost with a paid key: about 1.5–2 USD per student per full session; about 45–60 USD
  for one workshop of 30 students. Hosting (Vercel, Firebase free tier) is free.
- One developer, limited time: work phase by phase, commit and push at the end of each phase,
  agents work in parallel, each in its own git worktree on separate files (the owner approved this on
  2026-12-06), under the Team Lead rules in `Desktop\Production\CLAUDE.md`: a contract in `docs/` first, then QA at the level
  chosen in the plan (FULL for logic, forms, data and security; SMOKE for a new screen; none for small visual changes);
  merging, pushing and deploying wait for the owner.
- Do not edit `prompts/` unless the task says so. Ask before adding dependencies.

---

## 15. Roadmap

| Phase | Content | Status (2026-11-26) |
| --- | --- | --- |
| 1 | Foundation: auth, app shell, streaming chat, gamified UI | Done |
| 2 | Agent core: Stage Manager, prompt layers, tools, Empathy in full, code guards, evals | Done (real evals partly run) |
| 3 | Classroom: workshops, teams, roles, admin page, consent, research events, export | Done |
| — | Joining rework: 6-digit workshop code (no QR), password-locked rooms, wrong-code throttle, auto-delete empty rooms; design redesign proposal | In progress (contract v2 in `docs/rooms-contract.md`) |
| 4 | Define, Ideate-Divergent, Ideate-Convergent in full + "העבודה שלנו" panel | Built; Define verified with real Gemini; Divergent/Convergent evals pending (quota) |
| 5 | Real context and cognitive forcing UI: customer material upload, Project Brief, decide-first gate, collapsed suggestions, paste detection in composer, rating buttons | Planned |
| 6 | Prototype and Test: wireframes, stakeholder simulation, Test loop, end questionnaire | Planned |
| 7 | Workshop readiness: paid key, full evals, load test for 30 students, final consent text, fixes from a pilot | Planned |

---

## 16. Open questions for the lecturer

- Workshop date, number of students and teams.
- Budget for a paid Gemini key (needed before any real student uses the app).
- IRB: is approval needed, and the final consent text.
- Will teams bring real customer material, and in what form?
- Use the paper's questionnaire as is?
- Should names typed inside messages be removed from exports?
