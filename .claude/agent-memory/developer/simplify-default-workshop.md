---
name: simplify-default-workshop
description: 2-week simplification (Dec 2026) - one "default" workshop forced via /api/session; how routes were unhooked without breaking route tests
metadata:
  type: project
---

- Every student is in workshop id `"default"` (`src/lib/flow/default-workshop.ts`). `/api/session` forces `users/{uid}.activeWorkshop` to it on every sign-in, so server code that reads `activeWorkshop` (rooms, team, questionnaire) stays unchanged and old tests that join other workshops still pass. The client `useMyTeam` filters by the constant.
- Unhook pattern for a route that tests import: move the real handlers to a sibling non-route file (`join-handler.ts`, `brief-handlers.ts`), make `route.ts` answer 404, repoint test imports. A disabled GET needs `await connection()` (else it may be prerendered under cacheComponents).
- Everything disabled is listed with re-enable steps in `docs/DISABLED-FEATURES.md`; grep `DISABLED (docs/DISABLED-FEATURES.md)`.
- `ChatScreen.tsx` (brief prop) was outside Track A ownership; check whether the Team Lead removed it.

**Why:** owner's 2-week deadline (contract `docs/simplify-contract.md`, 2026-12-14).
**How to apply:** before re-enabling join codes or the brief, or touching flow/session. See [[rooms-gotchas]], [[closed-workshop-and-questionnaire]].
