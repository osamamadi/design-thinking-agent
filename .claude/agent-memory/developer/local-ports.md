---
name: local-ports
description: Other projects on this machine (signatures-app) hold ports 3000/4000/4400/4500; how to run e2e anyway
metadata:
  type: project
---

On the user's Windows machine, other projects (signatures-app: a Next dev server on 3000 and a firebase emulators:exec with its UI on 4000, hub on 4400, logging on 4500, plus a Java Firestore emulator on 8180/8191) are often running. Never kill them.

`npm run dev:all` stops when port 4000 is taken (it now pre-checks 9099/8080/4000 and prints a clear message). For e2e, run `firebase emulators:start --only auth,firestore --config <scratch firebase.json with ui disabled, hub 4410, logging 4510>`, then `next dev -p 3010`. The auth/firestore ports 9099/8080 stay the same, so `.env.local` still works.

**Why:** dev:all failed on 2026-11-24 because port 4000 was taken.
**How to apply:** check `netstat -ano` before starting the emulators, and stop only your own background tasks. See [[next16-gotchas]].
