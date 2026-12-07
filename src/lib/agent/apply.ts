// Applying the tool calls of a completed turn (pure). The result is merged into the project
// in the same transaction as the reply (src/lib/data/turns.ts).
import type { ToolCallChunk } from "@/lib/gemini/types";
import { studentGaveSource } from "@/lib/stage/student-input";
import { asStudentTexts, type StudentText } from "@/lib/stage/text-match";
import { pendingTransition, validateTransition, type StageState } from "@/lib/stage/transitions";
import type { Project, EvidenceRecord, PendingTransition } from "@/lib/types";
import { applyArtifactCalls, type ArtifactEffects } from "./apply-artifacts";
import { applyCompanionCalls } from "./apply-companion";
import type { ArtifactCall } from "./artifact-tool";
import type { CompanionToolCall } from "./prototype-tools";
import { validateToolCall, type ValidToolCall } from "./tools";

/** Only the fields that change; absent = untouched. Artifacts hold their full new value. */
export interface ToolEffects extends ArtifactEffects {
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
  /**
   * The same messages with their authors (team ideas take the author's first name from here).
   * Falls back to `recentStudentTexts` without authors.
   */
  recentStudentMessages?: readonly StudentText[];
  /**
   * The brief's customer and stakeholders text (server-only brief, read for this turn). A
   * simulated reaction or a feedback item may name a stakeholder from it. Absent = no brief.
   */
  briefStakeholders?: string;
}

const isArtifactCall = (call: ValidToolCall): call is ArtifactCall =>
  call.name === "update_artifact";
const isCompanionCall = (call: ValidToolCall): call is CompanionToolCall =>
  call.name === "render_wireframe" || call.name === "simulate_stakeholder";

/**
 * Order: `record_evidence`, `update_artifact` (see apply-artifacts.ts), the companion's
 * `render_wireframe` / `simulate_stakeholder` (apply-companion.ts), shortcut flag, then the
 * suggestion. A suggestion is judged against the artifacts saved BEFORE this turn (an artifact
 * saved for the first time never allows leaving the stage in the same turn) and against
 * evidence recorded now. Invalid calls (bad shape, not backed by the students' own words, the
 * wrong stage, or a transition the stage rules reject) are ignored and reported.
 */
export function applyToolCalls(
  state: ToolState,
  calls: Pick<ToolCallChunk, "name" | "args">[],
  now: number,
  context: ToolContext = { recentStudentTexts: [] },
): AppliedTools {
  const ignored: IgnoredToolCall[] = [];
  const valid: ValidToolCall[] = [];
  for (const call of calls) {
    const check = validateToolCall(call);
    if (check.ok) valid.push(check.call);
    else ignored.push({ name: call.name, reason: check.reason });
  }

  const effects: ToolEffects = {};
  const applied: ValidToolCall[] = [];
  for (const call of valid.filter((c) => c.name === "record_evidence")) {
    // Evidence from the brief may be replaced by the students' own words; chat evidence may not.
    const fromChat = state.evidence !== null && state.evidence.origin !== "brief";
    if (fromChat || effects.evidence) {
      ignored.push({ name: call.name, reason: "evidence already recorded" });
    } else if (!studentGaveSource(context.recentStudentTexts)) {
      ignored.push({ name: call.name, reason: "no student message names a source" });
    } else {
      effects.evidence = { source: call.source, recordedAt: now, origin: "chat" };
      applied.push(call);
    }
  }
  const messages = context.recentStudentMessages ?? asStudentTexts(context.recentStudentTexts);
  const briefStakeholders = context.briefStakeholders ?? "";
  const artifacts = applyArtifactCalls(
    state.stage,
    state.artifacts,
    valid.filter(isArtifactCall),
    messages,
    now,
    briefStakeholders,
  );
  Object.assign(effects, artifacts.effects);
  ignored.push(...artifacts.ignored);
  applied.push(...artifacts.applied);

  // The companion's wireframes and simulations are judged on the artifacts saved BEFORE this turn.
  const companion = applyCompanionCalls(
    state.stage,
    state.artifacts,
    valid.filter(isCompanionCall),
    messages,
    briefStakeholders,
    now,
  );
  Object.assign(effects, companion.effects);
  ignored.push(...companion.ignored);
  applied.push(...companion.applied);

  let shortcutRequests = state.shortcutRequests;
  for (const call of valid) {
    if (call.name === "flag_shortcut_request") {
      effects.shortcutRequests = ++shortcutRequests;
      applied.push(call);
    }
  }
  for (const call of valid) {
    if (call.name !== "suggest_stage_transition") continue;
    const check = validateTransition(
      { ...state, evidence: effects.evidence ?? state.evidence },
      call.to,
    );
    if (!check.ok) {
      ignored.push({ name: call.name, reason: check.reason });
      continue;
    }
    effects.pendingTransition = pendingTransition(call.to, call.reason, now);
    applied.push(call);
  }
  return { effects, applied, ignored };
}
