---
name: gemini-tools-gotchas
description: Gemini function-calling and repo tooling gotchas from Phase 2 (thought signatures, chunk.text warnings, prettier --check noise)
metadata:
  type: project
---

- Read streamed `candidates[0].content.parts` directly, never `chunk.text`: the SDK `console.warn`s on non-text (functionCall) parts. Skip `part.thought` parts.
- A follow-up request after tool calls must echo the model's functionCall parts WITH their `thoughtSignature` (Gemini 3 rejects them otherwise), then a user turn of functionResponse parts. Use `toolConfig.functionCallingConfig.mode = NONE` on the follow-up to get text only.
- `npx prettier --check .` reports ~65-85 files on a clean checkout (CRLF from git autocrlf on Windows), so it is not a usable gate; format only the files you touched.
- Prompt files are read with a dynamic stage file name, so `outputFileTracingIncludes: { "/api/chat": ["./prompts/**/*.md"] }` is required; verify in `.next/server/app/api/chat/route.js.nft.json` after a build.

**Why:** found while building Phase 2 tools (2026-11-24).
**How to apply:** before touching `src/lib/gemini/**` or adding prompt files. See [[next16-gotchas]].
