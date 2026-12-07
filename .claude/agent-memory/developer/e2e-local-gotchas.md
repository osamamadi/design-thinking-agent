---
name: e2e-local-gotchas
description: Driving the local e2e setup (emulators + scripted model) from an agent browser: popup sign-in fails, multi-account origins, hidden-tab cards, firebase config path rule
metadata:
  type: project
---

- Built 2026-12-07 on branch must-e2e (docs/E2E-LOCAL.md). `npm run e2e:emulators` / `e2e:dev` (port 3020+) / `e2e:seed` / `e2e:reset`.
- The Claude Browser pane opens the Auth emulator's Google popup IN the same tab -> "No matching frame". Use `await window.__dtaE2E.signIn(email, name)` on /sign-in (wait for hydration: poll until `window.__dtaE2E` exists).
- Several accounts in one browser: separate origins `localhost`, `team.localhost`, `admin.localhost` (each keeps its own Firebase auth; Next allows *.localhost in dev).
- In a background/hidden pane tab, framer-motion cards (the "כן, עוברים" transition card) may never render; reload the tab, then the button is there. Radios clicked by ref also missed; `element.click()` via JS works.
- Driving chat: set the textarea value with the native setter + `input` event, then dispatch a `keydown` Enter. A javascript_tool call times out at 45 s: send at most ~5 messages per call.
- firebase-tools refuses rules files outside the --config folder; the script copies rules/indexes into a temp `.uds-*` folder. TaskStop on the emulators leaves that folder behind: delete it.
- Emulator REST: `Authorization: Bearer owner` reads Firestore docs directly (handy to check stage/pendingTransition).

**Why:** cost several browser round-trips during the first e2e walk.
**How to apply:** before any QA/browser walk on the local e2e setup. See [[local-ports]], [[emulator-and-worktree-gotchas]].
