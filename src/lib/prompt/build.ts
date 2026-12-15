// System prompt layering (docs/phase-2-contract.md "Prompt layering"). Static layers first:
// base, guardrails, stage file, then the artifacts block (if any) and the state block.
// The last MODEL_HISTORY_MESSAGES (src/lib/chat/history.ts) are sent as chat history, not here.
import { stageFileName } from "@/lib/stage/order";
import { briefBlock } from "./brief-block";
import { artifactsBlock, BRIEF_IN_PROMPT, stateBlock, type PromptState } from "./state";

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
  // Static layers first, byte-identical between calls of a stage, so Google's implicit cache can
  // reuse that prefix; the per-turn layers (artifacts, state) come last.
  // DISABLED (docs/DISABLED-FEATURES-token-work.md): the brief block, between the stage file and
  // the artifacts block, is only built when BRIEF_IN_PROMPT is on.
  const layers = [
    base,
    guardrails,
    stage,
    BRIEF_IN_PROMPT ? briefBlock(state.brief) : null,
    artifactsBlock(state),
    stateBlock(state),
  ];
  return layers
    .map((layer) => layer?.replace(/\r\n/g, "\n").trim())
    .filter((layer): layer is string => Boolean(layer))
    .join(LAYER_SEPARATOR);
}
