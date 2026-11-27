---
name: rooms-gotchas
description: Rooms (digits-only workshop codes, v2 password rooms) traps: unicode escapes, client-safe format modules, BodyError, fake hashers in tests, throttle design, migration testing
metadata:
  type: project
---

- My Write/Edit/node -e tooling turns `‐`-style escapes into the literal characters on disk. Do not put unicode escapes in regexes; use code-point arithmetic (`codePointAt` + hex ranges), as in `src/lib/data/code-format.ts`.
- `src/lib/flow/body.ts` is imported by client code: never import `src/lib/data/codes.ts` (node:crypto) there; use the pure `code-format.ts`.
- Throttle counts each try UP FRONT in the lock-check transaction and clears it on a right code / password. This keeps parallel guesses at 5 max. v2 room joins: not_found and room_not_open are checked BEFORE the throttle (not counted).
- Every room mutation reads and writes `roomSummaries/{workshopId}` in the same transaction (serialises them per workshop). A summary whose rows lack boolean `open` is treated as missing and rebuilt.
- Scripts in `scripts/*.mjs` can be unit-tested from `src/**/*.test.ts` (allowJs). Write read/apply against a DocStore-shaped interface so the memory store works as the fake. Callback params coming from mjs functions are implicit any: annotate them in the test.
- `migrate-numeric-codes.mjs` dry run (read-only) is safe against the real project. Never use `--apply` (Team Lead only).

- Client (track B): a join link is routed through `flowStep({ pendingJoin })` (team -> "workshop"), not new redirects, because sign-in/onboarding all go through `/` -> AppFrame -> pathForStep. The /join gate would otherwise bounce a student with a workshop to /team before the code is used. JoinScreen holds via an in-memory hold tied to the active workshop id (released on success or workshop change); the holder cleanup is deferred one task because React dev double-mount would drop it.
- `(flow)` has no Suspense layout: a dynamic `[code]` client page using `useParams` needs a server `page.tsx` wrapping it in `<Suspense>` (cacheComponents).
- Long Bash heredocs with JS/TS test code fail to parse ("unexpected EOF"): write test files with the Write tool.
- Bash `node -e '...'` containing JS template `${...}` can trip the built-in rm-safety check (command refused). Use the Edit tool for such snippets.
- v2 (password rooms): hashing lives in `password.ts` (node:crypto) but the validators are in pure `password-format.ts` because body.ts is client-imported. `parseTeamActionBody` may return a `BodyError` (own status code); keep that pattern for any other "valid JSON, specific error" body.
- Tests that create many rooms should inject a fake `PasswordHasher` (room-fixture.ts `fakeScrypt`, test-world `fakeHasher`); real scrypt (~16 MB, tens of ms) only where the hash itself is under test. Route tests run real scrypt (routes take no deps).
- v2 client (track B): request bodies for `/api/team` are built by `teamBody` in `flow/client.ts` (typed `TeamActionBody`) so hook bodies are unit-testable without React. Client-side password checks (`passwordProblem` in `components/flow/routes.ts`) defer to `validatePassword` so they can't drift from the server. Changing `AdminErrorCode`/`FlowErrorCode` breaks every `Record<Code, string>` message map in `(app)/admin/errors.ts` / screens (C's files).

**Why:** found while building rooms tracks A and B (2026-11-26).
**How to apply:** before touching codes, throttle, rooms, scripts. See [[data-layer-gotchas]], [[view-as-and-quota-gotchas]].
