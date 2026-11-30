---
name: emulator-and-worktree-gotchas
description: Firestore emulator (test:rules) fails on this Windows machine without a Java tmpdir flag; agent worktrees need a node_modules junction for `next build`
metadata:
  type: project
---

- `npm run test:rules` (firebase emulators:exec, project demo-dta) fails here with "Firestore Emulator has exited with code: 1"; firestore-debug.log shows `Unable to establish loopback connection` / `UnixDomainSockets.connect ... Invalid argument` (JDK 21 WEPoll selector). Fix for the session only: `$env:JAVA_TOOL_OPTIONS = "-Djdk.net.unixdomain.tmpdir=<scratchpad dir>"`, then rerun. Not baked into package.json (machine-specific).
- The Admin SDK in emulator tests prints a harmless `MetadataLookupWarning ... ETIMEDOUT, ENOTFOUND` (credential probe); nothing reaches a real project with a `demo-` id.
- In an agent worktree (`.claude/worktrees/<id>`), vitest/tsc/eslint resolve the parent repo's node_modules, but `next build` (Turbopack) does NOT ("Could not find the Next.js package"). Create a junction: `New-Item -ItemType Junction -Path node_modules -Target <repo>/node_modules`. Vitest first creates `node_modules/.vite` in the worktree, which makes that New-Item fail silently: delete the dir first, then check `LinkType`.
- Emulator-only tests use `*.emulator-test.ts` + `vitest.rules.config.ts` so `npm test` (`*.test.ts`) never picks them up, and they throw at import when FIRESTORE_EMULATOR_HOST is missing.

**Why:** cost two build/emulator cycles in Phase 5 (2026-11-30).
**How to apply:** before running `test:rules` or `npm run build` in a worktree. See [[local-ports]], [[next16-gotchas]].
