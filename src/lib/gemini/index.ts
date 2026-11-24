// Server only. The model provider for /api/chat (Gemini).
// Never import from client code (pulls Node-only SDKs).
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createGeminiProvider } from "./gemini";
import type { ModelProvider } from "./types";

export { ModelError, type ModelProvider, type ModelTurn } from "./types";

let cached: ModelProvider | undefined;

export function getModelProvider(): ModelProvider {
  if (cached) return cached;
  cached = createGeminiProvider();
  return cached;
}

let systemPrompt: Promise<string> | undefined;

/** Phase 1 system prompt (`prompts/base.md`), read once per server process. */
export function loadSystemPrompt(): Promise<string> {
  systemPrompt ??= readFile(path.join(process.cwd(), "prompts", "base.md"), "utf8").then((text) =>
    text.trim(),
  );
  systemPrompt.catch(() => (systemPrompt = undefined));
  return systemPrompt;
}
