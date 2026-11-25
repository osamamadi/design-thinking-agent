// Applying the tool calls of a completed turn (pure). The result is merged into the project
// in the same transaction as the reply (src/lib/data/turns.ts).
import type { ToolCallChunk } from "@/lib/gemini/types";
import { studentGaveSource, studentWrotePersona } from "@/lib/stage/student-input";
import { pendingTransition, validateTransition, type StageState } from "@/lib/stage/transitions";
import type { Project, EvidenceRecord, PendingTransition, PersonaArtifact } from "@/lib/types";
import { validateToolCall, type ValidToolCall } from "./tools";

/** Only the fields that change; absent = untouched. */
export interface ToolEffects {
  persona?: PersonaArtifact;
  evidence?: EvidenceRecord;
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

/** The project after this turn's counters were updated (questions answered included). */
export type ToolState = StageState & Pick<Project, "shortcutRequests">;

/** What the students wrote (server-side facts the model cannot change). */
export interface ToolContext {
  /**
   * Student messages, oldest first, the current one last (the same window the model saw).
   * `update_artifact(persona)` is accepted only if one of the last 3 is a persona the students
   * wrote themselves; `record_evidence` only if one names a source of information.
   */
  recentStudentTexts: readonly string[];
}

/**
 * Order: `record_evidence`, `update_artifact`, shortcut flag, then the suggestion.
 * A suggestion is judged against the saved persona from BEFORE this turn (a persona saved for the
 * first time never allows leaving the stage in the same turn) and against evidence recorded now.
 * Invalid calls (bad shape, not backed by the students' own words, or a transition the stage
 * rules reject) are ignored and reported.
 */
export function applyToolCalls(
  state: ToolState,
  calls: Pick<ToolCallChunk, "name" | "args">[],
  now: number,
  context: ToolContext = { recentStudentTexts: [] },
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
    ...valid.filter((c) => c.name === "record_evidence"),
    ...valid.filter((c) => c.name === "update_artifact"),
    ...valid.filter((c) => c.name === "flag_shortcut_request"),
    ...valid.filter((c) => c.name === "suggest_stage_transition"),
  ];
  let shortcutRequests = state.shortcutRequests;
  for (const call of ordered) {
    if (call.name === "record_evidence") {
      if (state.evidence) {
        ignored.push({ name: call.name, reason: "evidence already recorded" });
        continue;
      }
      if (!studentGaveSource(context.recentStudentTexts)) {
        ignored.push({ name: call.name, reason: "no student message names a source" });
        continue;
      }
      effects.evidence = { source: call.source, recordedAt: now };
    } else if (call.name === "update_artifact") {
      if (!studentWrotePersona(context.recentStudentTexts)) {
        ignored.push({
          name: call.name,
          reason:
            "the students did not write a persona (no own text of 30+ words in their last 3 messages)",
        });
        continue;
      }
      const version = (effects.persona ?? state.artifacts.persona)?.version ?? 0;
      effects.persona = { content: call.content, updatedAt: now, version: version + 1 };
    } else if (call.name === "flag_shortcut_request") {
      effects.shortcutRequests = ++shortcutRequests;
    } else {
      const check = validateTransition(
        { ...state, evidence: effects.evidence ?? state.evidence },
        call.to,
      );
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
