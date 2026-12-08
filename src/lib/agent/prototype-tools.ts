// The companion's own Prototype / Test tools (docs/must-list-contract.md "Tools"):
// `render_wireframe` (a JSON spec passed as a STRING, parsed and validated here; never HTML or
// code) and `simulate_stakeholder` (an imagined reaction, always stored as a simulation).
// This file checks the SHAPE; the stage rules are checked when the calls are applied.
import type { ToolDeclaration } from "@/lib/gemini/types";
import { MAX_CHANGE_NOTE_CHARS } from "@/lib/stage/prototype-guards";
import { validateWireframe } from "@/lib/wireframe/schema";
import { LIMITS, type WireframeSpec } from "@/lib/wireframe/types";

export type CompanionToolCall =
  | { name: "render_wireframe"; spec: WireframeSpec; changeNote: string }
  | {
      name: "simulate_stakeholder";
      stakeholder: string;
      designDecision: string;
      reaction: string;
      checkQuestion: string;
    };

export const SIMULATION_LIMITS = {
  stakeholder: 200,
  design_decision: 300,
  reaction: 600,
  check_question: 300,
} as const;

export const RENDER_WIREFRAME_DECLARATION: ToolDeclaration = {
  name: "render_wireframe",
  description:
    "Prototype (and Test only after the team accepted or modified a change): draw a low-fidelity wireframe of the screen the TEAM described. " +
    'spec is a JSON string: {"components":[...]} with 1-20 components of type header{text}, text{text}, input{label, inputType: text|multiline|search|select|checkbox, placeholder?}, ' +
    "button{label, variant: primary|secondary}, list{items 1-6, title?}, card{title, text?, buttonLabel?}, image{caption}, nav_bar{items 2-5, activeIndex?} (at most one), " +
    "row{children: 2-3 of the others except row and nav_bar}. No ids, colours, sizes, HTML, URLs or code. Labels in the team's language. " +
    "Never before a prototype plan was saved in an earlier turn; at most one per turn. The server refuses an invalid spec.",
  parameters: {
    properties: {
      title: { type: "string", description: "The screen's title (max 60 characters)." },
      spec: { type: "string", description: "The wireframe spec as a JSON string (see above)." },
      change_note: {
        type: "string",
        description: "One short line: what this version shows or changed, in the team's language.",
      },
    },
    required: ["title", "spec", "change_note"],
  },
};

export const SIMULATE_STAKEHOLDER_DECLARATION: ToolDeclaration = {
  name: "simulate_stakeholder",
  description:
    "Prototype only: record an IMAGINED reaction of a stakeholder the team already named to one design decision in the wireframe. " +
    "It is a simulation (an assumption), never evidence and never test feedback; in your reply frame it as imagined and end with how to check it with the real customer. " +
    "Needs a plan and a wireframe from earlier turns; at most 2 per turn. Never in Test: there you never play the customer.",
  parameters: {
    properties: {
      stakeholder: { type: "string", description: "Who, as the team named them." },
      design_decision: {
        type: "string",
        description: "The design decision the reaction is about.",
      },
      reaction: { type: "string", description: "The imagined reaction (an assumption)." },
      check_question: {
        type: "string",
        description: "The question the team can ask the real customer to check it.",
      },
    },
    required: ["stakeholder", "design_decision", "reaction", "check_question"],
  },
};

type Check = { ok: true; call: CompanionToolCall } | { ok: false; reason: string };

const length = (text: string) => Array.from(text).length;
const text = (value: unknown) =>
  typeof value === "string" ? value.replace(/\s+/gu, " ").trim() : "";

/** Parses and validates the spec string; the `title` argument is the screen title. */
export function validateRenderWireframe(args: Record<string, unknown>): Check {
  const changeNote = text(args.change_note);
  if (!changeNote) return { ok: false, reason: "empty change_note" };
  if (length(changeNote) > MAX_CHANGE_NOTE_CHARS)
    return { ok: false, reason: "change_note too long" };
  const raw = args.spec;
  if (typeof raw !== "string" || !raw.trim()) return { ok: false, reason: "empty spec" };
  if (raw.length > LIMITS.maxInputChars) return { ok: false, reason: "spec too large" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "spec is not JSON" };
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { ok: false, reason: "spec is not an object" };
  }
  // The title argument wins; JSON.parse only makes plain objects, and the validator refuses
  // every unknown key (including "__proto__" as an own key).
  const title = typeof args.title === "string" ? args.title : (parsed as { title?: unknown }).title;
  const result = validateWireframe({ ...parsed, title });
  if (!result.ok) {
    const first = result.errors[0];
    return { ok: false, reason: `invalid spec: ${first.code} at ${first.path || "root"}` };
  }
  return { ok: true, call: { name: "render_wireframe", spec: result.spec, changeNote } };
}

export function validateSimulation(args: Record<string, unknown>): Check {
  const out: Record<string, string> = {};
  for (const [key, max] of Object.entries(SIMULATION_LIMITS)) {
    const value = text(args[key]);
    if (!value) return { ok: false, reason: `empty ${key}` };
    if (length(value) > max) return { ok: false, reason: `${key} too long` };
    out[key] = value;
  }
  return {
    ok: true,
    call: {
      name: "simulate_stakeholder",
      stakeholder: out.stakeholder,
      designDecision: out.design_decision,
      reaction: out.reaction,
      checkQuestion: out.check_question,
    },
  };
}
