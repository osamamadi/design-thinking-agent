---
name: must-list-a-gotchas
description: MUST-list track A traps (2026-12-06/07): CRLF files break multi-line PowerShell .Replace, BriefErrorCode lacks workshop_closed, admin counts come from project fields, ">=" store op
metadata:
  type: project
---

- Checked-out files are CRLF (core.autocrlf=true). A PowerShell `[IO.File]::ReadAllText(...).Replace(multiLineLF, ...)` silently matches nothing: normalise first with `.Replace("`r`n","`n")` and print MISSING when `-not $t.Contains(old)`. Single-line replacements still work, so a half-applied edit is easy to miss.
- `BriefErrorCode` (src/lib/brief/types.ts, header says Team Lead owns it) has no `workshop_closed`, and `he.brief.errors` is indexed by it (adding the code breaks C's BriefFooter typecheck). Track A returns `workshop_closed` from /api/brief via a local `BriefSaveOutcome` type; the client maps the 409 to `unknown` until the Team Lead adds the code + Hebrew text.
- Admin workshop poll counts = project `studentMessageCount` (kept by beginTurn, initialised once by counting) + floor(messageCount/2) replies; last activity = max(memberActivity, updatedAt). Projects without the field fall back to listAll. Relies on turns.ts (track B) still doing messageCount += 2 per finished turn.
- DocStore WhereOp has ">=" (single-field range, used alone); admin-store converts numeric values on "*At" fields to Timestamps.
- Test fixtures written with `w.say` do NOT maintain the project count fields; set them by hand or go through beginTurn.

**Why:** cost re-runs during the MUST-list track A work.
**How to apply:** before scripted edits on Windows, touching brief error codes, or admin read paths. See [[admin-export-gotchas]], [[data-layer-gotchas]].
