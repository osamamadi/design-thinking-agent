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

**Why:** cost real time in Phase 1. **How to apply:** check these first when a page errors in dev or screenshots are needed. Related: [[design-tokens-workshop-wall]].
