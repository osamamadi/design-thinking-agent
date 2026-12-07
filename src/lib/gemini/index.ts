// Server only. The model provider for /api/chat (Gemini).
// Never import from client code (pulls Node-only SDKs).
// The system prompt is built by src/lib/prompt (buildSystemPrompt).
import { scriptedModelEnabled } from "@/lib/firebase/dev-switches";
import { withCircuitBreaker } from "./breaker";
import { createGeminiProvider } from "./gemini";
import { createScriptedProvider } from "./scripted";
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

/**
 * The one provider of this server instance, behind a circuit breaker: the first 429 stops every
 * call to Gemini for 60 s (src/lib/gemini/breaker.ts), and rate-limited calls are never retried.
 * Dev only: DTA_SCRIPTED_MODEL swaps in the scripted model (no network, GEMINI_* never read);
 * scriptedModelEnabled throws when that switch is unsafe (production, real project).
 */
export function getModelProvider(): ModelProvider {
  if (cached) return cached;
  if (scriptedModelEnabled(process.env)) {
    cached = createScriptedProvider();
    return cached;
  }
  cached = withCircuitBreaker(createGeminiProvider(), {
    log: (message, details) => console.error(`[gemini] ${message}`, details ?? ""),
  });
  return cached;
}
