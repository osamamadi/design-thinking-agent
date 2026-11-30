---
name: emulator-and-worktree-gotchas
description: Why the Firestore emulator (test:rules) fails under %LOCALAPPDATA% on this Windows machine and how scripts/test-rules.mjs handles it; agent worktrees need their own node_modules for `next build`
metadata:
  type: project
---

- `npm run test:rules` failed here with "Firestore Emulator has exited with code: 1"; firestore-debug.log: `Unable to establish loopback connection` / `UnixDomainSockets.connect ... Invalid argument` (JDK 21 WEPoll selector pipe = AF_UNIX socket in `jdk.net.unixdomain.tmpdir`, default %TEMP%).
  Root cause found 2026-11-30: ANY folder under %LOCALAPPDATA% fails (fresh empty dirs too; short/long/slash forms irrelevant); folders elsewhere (C:\Users\<u>\x, Desktop, C:\Users\Public) work. Socket files created there cannot even be stat'ed or deleted afterwards ("The file cannot be accessed by the system"). Likely the packaged (MSIX) Claude desktop app's file-system filter over AppData. Paths whose socket path exceeds ~108 chars "work" only because bind fails and the JDK falls back to TCP loopback (why the scratchpad dir passed).
  Fixed on the wireframe branch (commit baac2bf): `test:rules` = `node scripts/test-rules.mjs`, which on Windows appends a quoted `-Djdk.net.unixdomain.tmpdir=<project>/.uds-XXXX` to JAVA_TOOL_OPTIONS and deletes the folder after. If that is not merged yet, set the flag by hand to a folder outside AppData.
- Leftover undeletable `socket_*` files sit in %TEMP% and %TEMP%\dta-sock-test (my test dir); delete them from a normal Explorer/terminal, not from a Claude shell.
- Port 8080/4400 "taken" right after another agent's emulator run = TIME_WAIT; just retry.
- The Admin SDK in emulator tests prints a harmless `MetadataLookupWarning ... ETIMEDOUT, ENOTFOUND`.
- In an agent worktree, vitest/tsc/eslint resolve the parent repo's node_modules, but `next build` (Turbopack) does NOT. Run `npm ci` in the worktree (delete `node_modules/.vite` first). A worktree dev/build needs placeholder NEXT_PUBLIC_FIREBASE_* env in the shell (never read .env.local).
- Emulator-only tests use `*.emulator-test.ts` + `vitest.rules.config.ts`.
- Write/Edit tools may turn `\uXXXX` escapes in source into the literal character (it happened for `\u2800` in a regex). After writing escapes, check the file for raw non-ASCII and re-escape with a node one-liner; in tests build such strings with String.fromCodePoint.

**Why:** cost several emulator/build cycles in Phase 5 (2026-11-30).
**How to apply:** before running `test:rules` or `npm run build` in a worktree, and when writing invisible-character code. See [[local-ports]], [[next16-gotchas]].
