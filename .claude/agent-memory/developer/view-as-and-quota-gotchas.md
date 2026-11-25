---
name: view-as-and-quota-gotchas
description: How "view as" (x-view-as) and Gemini quota (rate_limited) are wired, and how to test real route handlers with mocked Firebase Admin
metadata:
  type: project
---

- Permission checks must use `caller.role` (effective, lowered by a real admin's `x-view-as`), never `caller.realRole` and never `users/{uid}.role` read from Firestore. New client fetches must build headers with `requestHeaders(token)` from `src/lib/auth/view-as-client.ts`, or the view is silently lost.
- `useAuth().user.role` is the server's effective role from `/api/session`; `profile.role` from the Firestore listener is the REAL role. AppFrame keys the page subtree on the view so hooks remount on a switch.
- Only two roles since 2026-11-25: `admin` | `student` (owner removed `staff`). `canAccessAdmin(role)` takes no level; views are admin/student only; stale "staff" values (Firestore role, `x-view-as`, `dt-view-as`) must degrade to student/ignored, never error. "staff" still appears in prompts/ as a persona stakeholder word: not the role, leave it.
- No component-test infra (vitest env node, `*.test.ts` only): render components with `renderToStaticMarkup(createElement(...))` + `vi.mock("next/navigation")` (see `src/components/admin/admin-controls.test.ts`).
- Gemini quota = existing `rate_limited` code (not a new one). Retry policy lives in `modelRetryDelay` (`src/lib/gemini/errors.ts`), passed to `withRetry` as `retryDelay`: max one retry, only if the suggested wait <= 2 s.
- Real route handlers can be tested: `vi.mock("@/lib/firebase/admin")` (fake `verifyIdToken`) + `vi.mock("@/lib/data/admin-store")` (return a memory store), then `await import("@/app/api/.../route")`. See `src/lib/auth/view-as-routes.test.ts`.
- Bash heredocs containing big JS snippets sometimes fail to parse in this tool; `python` works (not `python3`) — or just use Write.

**Why:** built 2026-11-25 (view-as + quota UX task).
**How to apply:** before adding any API route, client fetch, or touching retry/Gemini errors. See [[gemini-tools-gotchas]], [[admin-export-gotchas]].
