---
name: next16-app-gotchas
description: Next 16 cacheComponents pitfalls and local visual-QA setup found while building the Design Thinking Agent UI
metadata:
  type: project
---

- With cacheComponents, a layout that renders a skeleton INSTEAD of `children` triggers dev error "Could not validate that a segment ... has instant navigation (dropped segment)". Always render children; hide them (`hidden`/`contents` wrapper) until auth resolves.
- usePathname/useParams under a dynamic route need a Suspense boundary; (app)/layout wraps AppFrame in Suspense.
- Dev server HMR can serve stale server modules -> fake hydration mismatches; restart before trusting them. Stopping the background shell does not kill node on Windows: find the PID on the port and stop it.
- Visual QA: no Playwright in the project; a playwright-core exists under the global n8n install (`npm root -g`/n8n/node_modules/playwright-core) and works with system Chrome via executablePath. Keep scripts in the scratchpad, never add deps.

- Playwright on the /dev labs: `getByLabel(..., {exact:true})` fails for selects wrapped in their <label>; use `label:has-text("X") select`. The /dev lab toolbars must sit below z-40, or they cover modal sheets in screenshots. Panel views need a tall viewport (the labs scroll an inner div, so fullPage captures only the viewport).
- `Date.now()` (incl. relativeDay() default arg) evaluated during render of a prerendered client page logs "unstable value Date.now()" (cacheComponents). Use fixed mock times; put clock reads in a child that only mounts when shown.
- Never run `prettier --write` on whole folders here: it rewrites CRLF working copies to LF and dirties every file. Format only the files you changed (if it happens, `git checkout -- <file>` per file; a piped while-loop failed silently once).

- Next 16 allows only ONE `next dev` per project dir: a second one on another port exits ("Another next dev server is already running", prints the PID/port). If a teammate's server for this dir is up, use its port and do not kill it.

**Why:** cost real time in Phase 1. **How to apply:** check these first when a page errors in dev or screenshots are needed. Related: [[design-tokens-workshop-wall]].
