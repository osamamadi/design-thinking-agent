// Server only (reads files). System prompt builder for /api/chat.
import { buildSystemPrompt as build } from "./build";
import { readPromptFile } from "./files";
import type { PromptState } from "./state";

export {
  BASE_FILE,
  GUARDRAILS_FILE,
  LAYER_SEPARATOR,
  stageFile,
  type PromptFileReader,
} from "./build";
export { createCachedReader, readPromptFile } from "./files";
export { savedArtifactsBlock } from "./artifacts-block";
export { briefBlock } from "./brief-block";
export { artifactsBlock, promptStateFor, stateBlock, type PromptState } from "./state";

/** The layered system prompt for `state`, from the cached `prompts/**` files. */
export function buildSystemPrompt(state: PromptState): Promise<string> {
  return build(state, readPromptFile);
}
