// The reply shown when the model called tools but wrote no text (pure). One model call per
// message: instead of asking the model again, pick the fixed question that matches what the
// server actually applied this turn (src/i18n/companion.he.ts).
import type { ValidToolCall } from "@/lib/agent/tools";
import { companionFallback, type FallbackKey } from "@/i18n/companion.he";

const ORDER: FallbackKey[] = [
  "shortcut",
  "transition",
  "persona",
  "problem",
  "values",
  "idea",
  "ratings",
  "chosen_idea",
  "prototype_plan",
  "wireframe",
  "simulation",
  "test_question",
  "test_feedback",
  "change_decision",
  "evidence",
];

function keyOf(call: ValidToolCall): FallbackKey {
  switch (call.name) {
    case "flag_shortcut_request":
      return "shortcut";
    case "suggest_stage_transition":
      return "transition";
    case "record_evidence":
      return "evidence";
    case "render_wireframe":
      return "wireframe";
    case "simulate_stakeholder":
      return "simulation";
    case "update_artifact":
      return call.type;
  }
}

/** The most important thing the turn did; "generic" when nothing was applied. */
export function fallbackKey(applied: readonly ValidToolCall[]): FallbackKey {
  const keys = new Set(applied.map(keyOf));
  return ORDER.find((key) => keys.has(key)) ?? "generic";
}

export function fallbackReply(applied: readonly ValidToolCall[]): string {
  return companionFallback[fallbackKey(applied)];
}
