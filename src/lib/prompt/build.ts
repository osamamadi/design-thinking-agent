// System prompt layering (docs/phase-2-contract.md "Prompt layering"). Static layers first:
// base, guardrails, stage file, then the artifacts block (if any) and the state block.
// The last 20 messages are sent as chat history, not as part of this string.
import { stageFileName } from "@/lib/stage/order";
import { artifactsBlock, stateBlock, type PromptState } from "./state";

/** Reads a prompt file by its path relative to `prompts/` (e.g. `stages/empathy.md`). */
export type PromptFileReader = (relativePath: string) => Promise<string>;

export const BASE_FILE = "base.md";
export const GUARDRAILS_FILE = "guardrails.md";
export const stageFile = (state: Pick<PromptState, "stage">) =>
  `stages/${stageFileName(state.stage)}`;

/** Separator between layers. */
export const LAYER_SEPARATOR = "\n\n---\n\n";

export async function buildSystemPrompt(
  state: PromptState,
  read: PromptFileReader,
): Promise<string> {
  const [base, guardrails, stage] = await Promise.all([
    read(BASE_FILE),
    read(GUARDRAILS_FILE),
    read(stageFile(state)),
  ]);
  const layers = [base, guardrails, stage, artifactsBlock(state), stateBlock(state)];
  return layers
    .map((layer) => layer?.trim())
    .filter((layer): layer is string => Boolean(layer))
    .join(LAYER_SEPARATOR);
}
