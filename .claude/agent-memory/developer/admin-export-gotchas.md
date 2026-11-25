---
name: admin-export-gotchas
description: Phase 3 admin/export traps: message counts, pseudonym ordering, CSV row splitting in tests, GET handlers with cacheComponents
metadata:
  type: project
---

- `project.messageCount` only grows by 2 per FINISHED turn (turns.ts), so a student message with no reply is missing from it. Admin counts and lastActivityAt are computed from `messages.listAll` instead.
- Pseudonyms (P001/T01) must be ordered by the sort keys (createdAt, id), never by sorting the code strings ("T100" < "T99" as strings). The Map insertion order is the code order.
- In CSV tests, split rows on `\r\n` only: a `\n` inside a message stays inside its quoted cell.
- GET route handlers under cacheComponents are prerendered unless they touch request data; ours read `request.headers` first, so they are dynamic. Dynamic `[id]` params are `Promise<{ id }>`; validate with `isValidId` before building a Firestore path.
- `npm run build` takes 3+ minutes on this machine; run it in the background.

**Why:** found while building Phase 3 Step 7 server side (2026-11-25).
**How to apply:** before touching `src/lib/admin/**` or `src/app/api/admin/**`. See [[data-layer-gotchas]], [[next16-gotchas]].
