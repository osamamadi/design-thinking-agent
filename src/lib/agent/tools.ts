// The companion's tools (function calling) and their server-side validation (pure).
// Every call is validated here; invalid calls are dropped with a reason for the server log.
import type { ToolCallChunk, ToolDeclaration } from "@/lib/gemini/types";
import { isStageId } from "@/lib/stage/order";
import type { StageId } from "@/lib/types";

export const MAX_ARTIFACT_CHARS = 4000;
export const MAX_REASON_CHARS = 300;
export const SHORTCUT_KINDS = ["persona", "ideas", "report", "other"] as const;
export type ShortcutKind = (typeof SHORTCUT_KINDS)[number];

export const TOOL_DECLARATIONS: ToolDeclaration[] = [
  {
    name: "update_artifact",
    description:
      "Save the team's persona exactly as the students wrote it (a faithful summary of their words, no invented details).",
    parameters: {
      properties: {
        type: { type: "string", description: "Artifact type.", enum: ["persona"] },
        content: {
          type: "string",
          description: "The persona, summarised from the students' text.",
        },
      },
      required: ["type", "content"],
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
      "Record that the student asked you to do the work for them (write a persona, give ideas, write the report).",
    parameters: {
      properties: {
        kind: { type: "string", description: "What they asked for.", enum: [...SHORTCUT_KINDS] },
      },
      required: ["kind"],
    },
  },
];

export type ValidToolCall =
  | { name: "update_artifact"; type: "persona"; content: string }
  | { name: "suggest_stage_transition"; to: StageId; reason: string }
  | { name: "flag_shortcut_request"; kind: ShortcutKind };

export type ToolCallCheck = { ok: true; call: ValidToolCall } | { ok: false; reason: string };

const length = (text: string) => Array.from(text).length;

/** Validates the shape of one call (stage rules are checked when it is applied). */
export function validateToolCall(call: Pick<ToolCallChunk, "name" | "args">): ToolCallCheck {
  const args = call.args;
  switch (call.name) {
    case "update_artifact": {
      if (args.type !== "persona") return { ok: false, reason: "unsupported artifact type" };
      const content = typeof args.content === "string" ? args.content.trim() : "";
      if (!content) return { ok: false, reason: "empty content" };
      if (length(content) > MAX_ARTIFACT_CHARS) return { ok: false, reason: "content too long" };
      return { ok: true, call: { name: "update_artifact", type: "persona", content } };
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
    default:
      return { ok: false, reason: "unknown tool" };
  }
}
