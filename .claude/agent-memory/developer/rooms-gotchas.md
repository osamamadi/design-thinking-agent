---
name: rooms-gotchas
description: Rooms + digits-only codes (2026-11-26) traps: unicode escapes in tooling, client-safe code-format module, throttle design, migration script testing
metadata:
  type: project
---

- My Write/Edit/node -e tooling turns `‐`-style escapes into the literal characters on disk. Do not put unicode escapes in regexes; use code-point arithmetic (`codePointAt` + hex ranges), as in `src/lib/data/code-format.ts`.
- `src/lib/flow/body.ts` is imported by client code: never import `src/lib/data/codes.ts` (node:crypto) there; use the pure `code-format.ts`.
- Throttle counts each try UP FRONT in the lock-check transaction and clears it on a right code (any result other than wrong_code/not_found). This keeps parallel guesses at 5 max.
- Every room mutation reads and writes `roomSummaries/{workshopId}`; that shared doc is what makes the per-workshop room-code uniqueness race-free in Firestore.
- Scripts in `scripts/*.mjs` can be unit-tested from `src/**/*.test.ts` (allowJs). Write read/apply against a DocStore-shaped interface so the memory store works as the fake. Callback params coming from mjs functions are implicit any: annotate them in the test.
- `migrate-numeric-codes.mjs` dry run (read-only) is safe against the real project. Never use `--apply` (Team Lead only).

- Client (track B): a join link is routed through `flowStep({ pendingJoin })` (team -> "workshop"), not new redirects, because sign-in/onboarding all go through `/` -> AppFrame -> pathForStep. The /join gate would otherwise bounce a student with a workshop to /team before the code is used. JoinScreen holds via an in-memory hold tied to the active workshop id (released on success or workshop change); the holder cleanup is deferred one task because React dev double-mount would drop it.
- `(flow)` has no Suspense layout: a dynamic `[code]` client page using `useParams` needs a server `page.tsx` wrapping it in `<Suspense>` (cacheComponents).
- Long Bash heredocs with JS/TS test code fail to parse ("unexpected EOF"): write test files with the Write tool.

**Why:** found while building rooms tracks A and B (2026-11-26).
**How to apply:** before touching codes, throttle, rooms, scripts. See [[data-layer-gotchas]], [[view-as-and-quota-gotchas]].
