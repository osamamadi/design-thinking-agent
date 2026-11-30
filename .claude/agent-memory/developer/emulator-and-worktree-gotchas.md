---
name: emulator-and-worktree-gotchas
description: Firestore emulator (test:rules) fails on this Windows machine without a Java tmpdir flag; agent worktrees need a node_modules junction for `next build`
metadata:
  type: project
---

- `npm run test:rules` (firebase emulators:exec, project demo-dta) fails here with "Firestore Emulator has exited with code: 1"; firestore-debug.log shows `Unable to establish loopback connection` / `UnixDomainSockets.connect ... Invalid argument` (JDK 21 WEPoll selector). Fix for the session only: `$env:JAVA_TOOL_OPTIONS = "-Djdk.net.unixdomain.tmpdir=<scratchpad dir>"`, then rerun. Not baked into package.json (machine-specific).
- The Admin SDK in emulator tests prints a harmless `MetadataLookupWarning ... ETIMEDOUT, ENOTFOUND` (credential probe); nothing reaches a real project with a `demo-` id.
- In an agent worktree (`.claude/worktrees/<id>`), vitest/tsc/eslint resolve the parent repo's node_modules, but `next build` (Turbopack) does NOT ("Could not find the Next.js package"). A junction to the parent node_modules does not help either (Turbopack refuses files outside the workspace root). Run `npm ci` in the worktree (locked versions, ~2 min, package-lock unchanged); delete the `node_modules/.vite` cache dir vitest left there first.
- Emulator-only tests use `*.emulator-test.ts` + `vitest.rules.config.ts` so `npm test` (`*.test.ts`) never picks them up, and they throw at import when FIRESTORE_EMULATOR_HOST is missing.

**Why:** cost two build/emulator cycles in Phase 5 (2026-11-30).
**How to apply:** before running `test:rules` or `npm run build` in a worktree. See [[local-ports]], [[next16-gotchas]].
