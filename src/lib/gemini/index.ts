// Server only. The model provider for /api/chat (Gemini).
// Never import from client code (pulls Node-only SDKs).
// The system prompt is built by src/lib/prompt (buildSystemPrompt).
import { createGeminiProvider } from "./gemini";
import type { ModelProvider } from "./types";

export {
  ModelError,
  type ModelChunk,
  type ModelProvider,
  type ModelTurn,
  type ToolCallChunk,
  type ToolDeclaration,
} from "./types";

let cached: ModelProvider | undefined;

export function getModelProvider(): ModelProvider {
  if (cached) return cached;
  cached = createGeminiProvider();
  return cached;
}
