---
name: next16-gotchas
description: Next 16 + cacheComponents build gotchas hit in this project (route segment config, server-only, env)
metadata:
  type: project
---

- `export const runtime = "nodejs"` in a route handler FAILS the build when `cacheComponents: true` ("not compatible"). Node is the default anyway, so leave it out. `dynamic`/`revalidate` are also removed.
- The `server-only` npm package is NOT installed. Importing it breaks tsc and vitest, and adding it would be a new dependency. Use a comment instead.
- `firebase-admin` is on Next's default serverExternalPackages list, so no config is needed.
- Prettier cannot parse `firestore.rules`. Leave it out of `prettier --write` globs.

**Why:** these cost a build cycle in Phase 1 (2026-11-24).
**How to apply:** check them before touching `src/app/api/**` or the formatting scripts. See [[local-ports]].
