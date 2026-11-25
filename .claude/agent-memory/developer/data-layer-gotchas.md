---
name: data-layer-gotchas
description: Phase 3 data-layer traps (store queries, rules test parser, git index, CRLF noise in git status)
metadata:
  type: project
---

- `DocStore.list` / `tx.list` take optional `where` (`==`, `array-contains`) and optional `orderBy`. Never combine `where` with `orderBy` on another field (needs a composite index the project deliberately does not have): filter, then sort in memory.
- One-team-per-workshop is checked with `tx.list(teams where memberIds array-contains uid)` inside the transaction (Admin `t.get(query)`); team codes are reserved in the same transaction by reading `teamCodes/{code}` first.
- `newUserDoc` must keep EXACTLY the client create-rule keys; `src/lib/firebase/rules.test.ts` cross-checks it against `isValidNewUser` in firestore.rules. Server-only user fields are added next to it (`createWithRole`).
- Rules-file parser: match paths contain braces (`{uid}`), so tokenise `match <path> {` as one token, not char-by-char.
- `git status` on a clean-ish checkout shows ~60 UI files as `M` that are only CRLF noise; use `git diff --ignore-cr-at-eol --stat` to see real changes. Do not `git rm` (it stages); the Team Lead commits.

- The memory store's `transaction` does NOT serialise or retry: two overlapping transactions both commit. Test races (409 lock) by awaiting the first turn's pre-stream step, not by `Promise.all`.
- In chat turn tests, the reply is saved at `max(now(), startedAt + 1)`, so events written by `completeTurn` have `at = startedAt + 1` with a frozen clock.

**Why:** found while building Phase 3 Steps 1-3 and 5-6 (2026-11-25).
**How to apply:** before touching `src/lib/data/**`, `firestore.rules`, or reporting changed files. See [[next16-gotchas]], [[evals-gotchas]].
