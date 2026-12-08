---
name: closed-workshop-and-questionnaire
description: Closed-workshop checks (isWorkshopClosed in tx, admin actions exempt), questionnaire all-items rule + wide export, /dev layout guard, contrast check recipe
metadata:
  type: project
---

- Closed check everywhere = `isWorkshopClosed(teamData, workshopData)` from `src/lib/data/workshops.ts`, read INSIDE the transaction (team copy OR workshop doc). Student writes (chat, stage, brief, wireframe, /api/team create/join/leave/set_password) refuse with `workshop_closed`; admin remove/move/reset-password must keep working after a close (decided 2026-12-08). Tests: `src/lib/flow/closed-team-actions.test.ts`, `src/lib/data/workshop-closed.test.ts`.
- Questionnaire (2026-12-08): items carry `section`, `text` (English original), `he`; POST must answer EVERY item (`isComplete` in server.ts); export is WIDE via `questionnaireHeader(ids)`. The paper's real items replace placeholders ONLY in `src/lib/questionnaire/items.ts`; never invent them. Hebrew section headings live in `end.q.sections`, keyed by exact section string.
- `/dev/*`: `src/app/dev/layout.tsx` is the single production 404 guard; `src/app/dev/dev-guard.test.ts` scans page files.
- Contrast numbers: compute WCAG ratios with a small `node -` script from the `--c-*` tokens in `src/app/globals.css` (light block ~line 21, dark ~line 73). Never fake "inactive" with opacity: it failed AA (2.8:1 light).
- Owner's PC can be low on RAM: Team Lead may forbid dev server / next build; verify with typecheck, lint, npm test.

**Why:** must-fix-b task. **How to apply:** any new student write route, questionnaire swap, or new dev lab. See [[rooms-gotchas]], [[admin-export-gotchas]].
