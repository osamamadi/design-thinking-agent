---
name: windows-shell-edit-gotchas
description: PowerShell 5.1 pitfalls when editing this repo's CRLF files (silent .Replace misses, BOM), passing file lists to npx, and why `npm run typecheck` not plain tsc
metadata:
  type: project
---

- Source files are CRLF on disk. A PowerShell `.Replace("a`nb", ...)` on a multi-line string silently matches nothing. Use the Edit tool, or normalise `\r\n` first.
- `Set-Content -Encoding utf8` in PowerShell 5.1 writes a BOM. Write with `[IO.File]::WriteAllText(path, text, (New-Object Text.UTF8Encoding $false))`.
- `npx prettier --write $files` through `npx.ps1` passes the array as ONE string ("No files matching"). Call `& npx.cmd prettier --write @files`.
- Bash tool in an isolated worktree refuses compound git pipelines; run git in PowerShell instead.
- Plain `npx tsc` fails on LayoutProps; `npm run typecheck` runs `next typegen` first.
- vitest (`npm test`) does NOT typecheck: tests that pass can still fail typecheck (casts on wireframe unions need `as unknown as`; `WireframeSpec` lives in `@/lib/wireframe/types`, not `@/lib/types`).

**Why:** each cost a debugging cycle on the MUST-list Track B (2026-12-07).
**How to apply:** whenever editing files or running formatters/typecheck from PowerShell here. See [[emulator-and-worktree-gotchas]].
