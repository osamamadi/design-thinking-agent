// Applying the tool calls of a completed turn (pure). The result is merged into the conversation
// in the same transaction as the reply (src/lib/data/turns.ts).
import type { ToolCallChunk } from "@/lib/gemini/types";
import { pendingTransition, validateTransition, type StageState } from "@/lib/stage/transitions";
import type { Conversation, PendingTransition, PersonaArtifact } from "@/lib/types";
import { validateToolCall, type ValidToolCall } from "./tools";

/** Only the fields that change; absent = untouched. */
export interface ToolEffects {
  persona?: PersonaArtifact;
  pendingTransition?: PendingTransition;
  shortcutRequests?: number;
}

export interface IgnoredToolCall {
  name: string;
  reason: string;
}

export interface AppliedTools {
  effects: ToolEffects;
  applied: ValidToolCall[];
  ignored: IgnoredToolCall[];
}

/** The conversation after this turn's counters were updated (questions answered included). */
export type ToolState = StageState & Pick<Conversation, "shortcutRequests">;

/**
 * `update_artifact` runs first, so a suggestion in the same turn sees the new persona.
 * Invalid calls (bad shape, or a transition the stage rules reject) are ignored and reported.
 */
export function applyToolCalls(
  state: ToolState,
  calls: Pick<ToolCallChunk, "name" | "args">[],
  now: number,
): AppliedTools {
  const effects: ToolEffects = {};
  const applied: ValidToolCall[] = [];
  const ignored: IgnoredToolCall[] = [];
  const valid: ValidToolCall[] = [];
  for (const call of calls) {
    const check = validateToolCall(call);
    if (check.ok) valid.push(check.call);
    else ignored.push({ name: call.name, reason: check.reason });
  }

  const ordered = [
    ...valid.filter((c) => c.name === "update_artifact"),
    ...valid.filter((c) => c.name === "flag_shortcut_request"),
    ...valid.filter((c) => c.name === "suggest_stage_transition"),
  ];
  let shortcutRequests = state.shortcutRequests;
  for (const call of ordered) {
    if (call.name === "update_artifact") {
      effects.persona = { content: call.content, updatedAt: now };
    } else if (call.name === "flag_shortcut_request") {
      effects.shortcutRequests = ++shortcutRequests;
    } else {
      const artifacts = effects.persona
        ? { ...state.artifacts, persona: effects.persona }
        : state.artifacts;
      const check = validateTransition({ ...state, artifacts }, call.to);
      if (!check.ok) {
        ignored.push({ name: call.name, reason: check.reason });
        continue;
      }
      effects.pendingTransition = pendingTransition(call.to, call.reason, now);
    }
    applied.push(call);
  }
  return { effects, applied, ignored };
}
