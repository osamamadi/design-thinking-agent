// The companion's tools (function calling) and their server-side validation (pure).
// Every call is validated here; invalid calls are dropped with a reason for the server log.
import type { ToolCallChunk, ToolDeclaration } from "@/lib/gemini/types";
import { isStageId } from "@/lib/stage/order";
import { EVIDENCE_SOURCES, type EvidenceSource, type StageId } from "@/lib/types";
import {
  UPDATE_ARTIFACT_DECLARATION,
  validateArtifactCall,
  type ArtifactCall,
} from "./artifact-tool";
import {
  RENDER_WIREFRAME_DECLARATION,
  SIMULATE_STAKEHOLDER_DECLARATION,
  validateRenderWireframe,
  validateSimulation,
  type CompanionToolCall,
} from "./prototype-tools";

export { MAX_ARTIFACT_CHARS } from "./artifact-tool";
export const MAX_REASON_CHARS = 300;
export const SHORTCUT_KINDS = [
  "persona",
  "ideas",
  "report",
  "wireframe",
  "test_plan",
  "other",
] as const;
export type ShortcutKind = (typeof SHORTCUT_KINDS)[number];

export const TOOL_DECLARATIONS: ToolDeclaration[] = [
  UPDATE_ARTIFACT_DECLARATION,
  {
    name: "record_evidence",
    description:
      "Record that the students said, in their own words, where their information about the users comes from (interviews, observations or data). Never call it on a guess or because you assume interviews exist; the server ignores the call unless a student message names the source.",
    parameters: {
      properties: {
        source: {
          type: "string",
          description: "Where the information comes from.",
          enum: [...EVIDENCE_SOURCES],
        },
      },
      required: ["source"],
    },
  },
  {
    name: "suggest_stage_transition",
    description:
      "Suggest moving to the next Design Thinking stage. The students must confirm; the server may ignore it.",
    parameters: {
      properties: {
        to: { type: "string", description: "The next stage id, e.g. define." },
        reason: { type: "string", description: "One short line: why the team looks ready." },
      },
      required: ["to", "reason"],
    },
  },
  {
    name: "flag_shortcut_request",
    description:
      "Record that the student asked you to do the work for them (write a persona, give ideas, design the screen for them, write the test plan or questions, invent the customer's feedback, write the report).",
    parameters: {
      properties: {
        kind: { type: "string", description: "What they asked for.", enum: [...SHORTCUT_KINDS] },
      },
      required: ["kind"],
    },
  },
  // Stage-gated in code (src/lib/agent/apply-companion.ts); the stage prompts say when to use them.
  RENDER_WIREFRAME_DECLARATION,
  SIMULATE_STAKEHOLDER_DECLARATION,
];

export type ValidToolCall =
  | ArtifactCall
  | CompanionToolCall
  | { name: "record_evidence"; source: EvidenceSource }
  | { name: "suggest_stage_transition"; to: StageId; reason: string }
  | { name: "flag_shortcut_request"; kind: ShortcutKind };

export type ToolCallCheck = { ok: true; call: ValidToolCall } | { ok: false; reason: string };

const length = (text: string) => Array.from(text).length;

/** Validates the shape of one call (stage rules are checked when it is applied). */
export function validateToolCall(call: Pick<ToolCallChunk, "name" | "args">): ToolCallCheck {
  const args = call.args;
  switch (call.name) {
    case "update_artifact":
      return validateArtifactCall(args);
    case "record_evidence": {
      const source = (EVIDENCE_SOURCES as readonly unknown[]).includes(args.source)
        ? (args.source as EvidenceSource)
        : null;
      if (!source) return { ok: false, reason: "unknown evidence source" };
      return { ok: true, call: { name: "record_evidence", source } };
    }
    case "suggest_stage_transition": {
      if (!isStageId(args.to)) return { ok: false, reason: "unknown stage" };
      const reason = typeof args.reason === "string" ? args.reason.trim() : "";
      if (!reason) return { ok: false, reason: "empty reason" };
      if (length(reason) > MAX_REASON_CHARS) return { ok: false, reason: "reason too long" };
      return { ok: true, call: { name: "suggest_stage_transition", to: args.to, reason } };
    }
    case "flag_shortcut_request": {
      const kind = (SHORTCUT_KINDS as readonly unknown[]).includes(args.kind)
        ? (args.kind as ShortcutKind)
        : "other";
      return { ok: true, call: { name: "flag_shortcut_request", kind } };
    }
    case "render_wireframe":
      return validateRenderWireframe(args);
    case "simulate_stakeholder":
      return validateSimulation(args);
    default:
      return { ok: false, reason: "unknown tool" };
  }
}
