// `update_artifact`: one tool for every stage artifact (keeps the tool count low). The provider
// declaration format is flat string parameters only (src/lib/gemini/types.ts), so each `type`
// uses its own subset of flat arguments; `values` is saved ONE value per call (upsert), not as a
// nested list (docs/phase-4-contract.md "Tools"). This file checks the SHAPE of a call; whether
// the students' own words allow it is checked when it is applied (src/lib/agent/apply.ts).
import type { ToolDeclaration } from "@/lib/gemini/types";
import { CRITERIA } from "@/lib/stage/levels";
import type { Level } from "@/lib/types";
import {
  TEST_ARTIFACT_HELP,
  TEST_ARTIFACT_PARAMETERS,
  validateTestArtifactCall,
  type TestArtifactCall,
} from "./artifact-tool-test";

export const MAX_ARTIFACT_CHARS = 4000;
/** problem.hmw, an idea, a justification. */
export const MAX_SENTENCE_CHARS = 600;
/** mainValue, stakeholder, a value. */
export const MAX_SHORT_CHARS = 200;
export const MAX_VALUE_PRIORITY = 12;

export const ARTIFACT_TYPES = [
  "persona",
  "problem",
  "values",
  "idea",
  "ratings",
  "chosen_idea",
  "prototype_plan",
  "test_question",
  "test_feedback",
  "change_decision",
] as const;
export type ArtifactCallType = (typeof ARTIFACT_TYPES)[number];
const LEVELS: readonly Level[] = ["low", "medium", "high"];

export type ArtifactCall =
  | { name: "update_artifact"; type: "persona"; content: string }
  | {
      name: "update_artifact";
      type: "problem";
      hmw: string;
      mainValue: string;
      stakeholder: string;
    }
  | {
      name: "update_artifact";
      type: "values";
      value: string;
      stakeholder: string;
      priority: number;
    }
  | { name: "update_artifact"; type: "idea"; text: string; author: "team" | "companion" }
  | {
      name: "update_artifact";
      type: "ratings";
      ideaId: string;
      desirability: Level;
      feasibility: Level;
      viability: Level;
      innovation: Level;
      complexity: Level;
    }
  | { name: "update_artifact"; type: "chosen_idea"; ideaId: string; justification: string }
  | TestArtifactCall;

const levelParam = (what: string) => ({
  type: "string" as const,
  description: `ratings: the level the TEAM said for ${what}.`,
  enum: [...LEVELS],
});

/** What each type means, for the tool description (one stage's types are sent per call). */
const ARTIFACT_HELP: Record<ArtifactCallType, string> = {
  persona: "persona (empathy): content. ",
  problem: "problem (define): hmw = the team's own How-Might-We sentence, mainValue, stakeholder. ",
  values:
    "values (define): ONE value per call: value, stakeholder, priority (1 = most important); call again to change it. ",
  idea: "idea (ideate-divergent): ADDS one idea: text, author team|companion; a companion idea only after the team wrote one in this message, max 2 per turn. ",
  ratings:
    "ratings (ideate-convergent): ideaId + the five levels exactly as the team rated them; never rate first. ",
  chosen_idea: "chosen_idea (ideate-convergent): ideaId + the team's own justification. ",
  ...TEST_ARTIFACT_HELP,
};

const ALL_PROPERTIES: ToolDeclaration["parameters"]["properties"] = {
  content: { type: "string", description: "persona: summarised from the students' text." },
  hmw: {
    type: "string",
    description: "problem: the team's How-Might-We sentence, as written.",
  },
  mainValue: { type: "string", description: "problem: the main value, in the team's words." },
  stakeholder: {
    type: "string",
    description:
      "problem / values: who gets this value; test_question / test_feedback: the person (the team's words).",
  },
  value: { type: "string", description: "values: one value, in the team's words." },
  priority: { type: "string", description: "values: the team's priority, 1 = most important." },
  text: { type: "string", description: "idea: the idea in the author's words." },
  author: { type: "string", description: "idea: who wrote it.", enum: ["team", "companion"] },
  ideaId: { type: "string", description: "ratings / chosen_idea: the idea id, e.g. i3." },
  desirability: levelParam("desirability"),
  feasibility: levelParam("feasibility"),
  viability: levelParam("viability"),
  innovation: levelParam("innovation"),
  complexity: levelParam("complexity"),
  justification: {
    type: "string",
    description: "chosen_idea: why the team chose it, in the team's words.",
  },
  ...TEST_ARTIFACT_PARAMETERS,
};

/** Which types use each parameter (the per-stage declaration keeps only its types' ones). */
const PARAMETER_TYPES: Record<string, readonly ArtifactCallType[]> = {
  content: ["persona"],
  hmw: ["problem"],
  mainValue: ["problem"],
  stakeholder: ["problem", "values", "test_question", "test_feedback"],
  value: ["values"],
  priority: ["values"],
  text: ["idea"],
  author: ["idea"],
  ideaId: ["ratings", "chosen_idea"],
  desirability: ["ratings"],
  feasibility: ["ratings"],
  viability: ["ratings"],
  innovation: ["ratings"],
  complexity: ["ratings"],
  justification: ["chosen_idea"],
  description: ["prototype_plan"],
  users: ["prototype_plan"],
  task: ["prototype_plan"],
  testGoal: ["prototype_plan"],
  successSignal: ["prototype_plan"],
  question: ["test_question"],
  feedback: ["test_feedback"],
  kind: ["test_feedback"],
  feedbackId: ["change_decision"],
  change: ["change_decision"],
  decision: ["change_decision"],
  reason: ["change_decision"],
};

/** `update_artifact` for the given types only (their help text and parameters). */
export function updateArtifactDeclaration(types: readonly ArtifactCallType[]): ToolDeclaration {
  const properties = Object.fromEntries(
    Object.entries(ALL_PROPERTIES).filter(([key]) =>
      (PARAMETER_TYPES[key] ?? []).some((t) => types.includes(t)),
    ),
  );
  return {
    name: "update_artifact",
    description:
      "Save one piece of the team's work, ONLY from what the students themselves wrote (never your own words, never a guess). " +
      types.map((t) => ARTIFACT_HELP[t]).join("") +
      "The server ignores calls the students' words do not back.",
    parameters: {
      properties: {
        type: { type: "string", description: "Artifact type.", enum: [...types] },
        ...properties,
      },
      required: ["type"],
    },
  };
}

/** Every type (the full declaration; the chat sends one stage's types, see tools.ts). */
export const UPDATE_ARTIFACT_DECLARATION: ToolDeclaration =
  updateArtifactDeclaration(ARTIFACT_TYPES);

export type ArtifactCallCheck = { ok: true; call: ArtifactCall } | { ok: false; reason: string };

const length = (text: string) => Array.from(text).length;
/** Trimmed string argument with inner whitespace collapsed; "" when missing. */
const text = (value: unknown) =>
  typeof value === "string" ? value.replace(/\s+/gu, " ").trim() : "";

function bounded(args: Record<string, unknown>, keys: readonly string[], max: number) {
  const out: Record<string, string> = {};
  for (const key of keys) {
    const value = text(args[key]);
    if (!value) return { reason: `empty ${key}` };
    if (length(value) > max) return { reason: `${key} too long` };
    out[key] = value;
  }
  return { values: out };
}

function priorityOf(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(text(value));
  return Number.isInteger(n) && n >= 1 && n <= MAX_VALUE_PRIORITY ? n : null;
}

const isLevel = (value: unknown): value is Level => (LEVELS as readonly unknown[]).includes(value);

/** Shape check of one `update_artifact` call. */
export function validateArtifactCall(args: Record<string, unknown>): ArtifactCallCheck {
  const name = "update_artifact" as const;
  switch (args.type) {
    case "persona": {
      const content = typeof args.content === "string" ? args.content.trim() : "";
      if (!content) return { ok: false, reason: "empty content" };
      if (length(content) > MAX_ARTIFACT_CHARS) return { ok: false, reason: "content too long" };
      return { ok: true, call: { name, type: "persona", content } };
    }
    case "problem": {
      const long = bounded(args, ["hmw"], MAX_SENTENCE_CHARS);
      const short = bounded(args, ["mainValue", "stakeholder"], MAX_SHORT_CHARS);
      if (!long.values) return { ok: false, reason: long.reason };
      if (!short.values) return { ok: false, reason: short.reason };
      const { hmw } = long.values;
      const { mainValue, stakeholder } = short.values;
      return { ok: true, call: { name, type: "problem", hmw, mainValue, stakeholder } };
    }
    case "values": {
      const short = bounded(args, ["value", "stakeholder"], MAX_SHORT_CHARS);
      if (!short.values) return { ok: false, reason: short.reason };
      const priority = priorityOf(args.priority);
      if (priority === null) return { ok: false, reason: "priority must be 1-12" };
      const { value, stakeholder } = short.values;
      return { ok: true, call: { name, type: "values", value, stakeholder, priority } };
    }
    case "idea": {
      const long = bounded(args, ["text"], MAX_SENTENCE_CHARS);
      if (!long.values) return { ok: false, reason: long.reason };
      if (args.author !== "team" && args.author !== "companion") {
        return { ok: false, reason: "unknown idea author" };
      }
      return {
        ok: true,
        call: { name, type: "idea", text: long.values.text, author: args.author },
      };
    }
    case "ratings": {
      const ideaId = text(args.ideaId);
      if (!/^i\d{1,3}$/u.test(ideaId)) return { ok: false, reason: "bad idea id" };
      for (const c of CRITERIA) {
        if (!isLevel(args[c])) return { ok: false, reason: `missing ${c} level` };
      }
      const [desirability, feasibility, viability, innovation, complexity] = CRITERIA.map(
        (c) => args[c] as Level,
      );
      return {
        ok: true,
        call: {
          name,
          type: "ratings",
          ideaId,
          desirability,
          feasibility,
          viability,
          innovation,
          complexity,
        },
      };
    }
    case "chosen_idea": {
      const ideaId = text(args.ideaId);
      if (!/^i\d{1,3}$/u.test(ideaId)) return { ok: false, reason: "bad idea id" };
      const long = bounded(args, ["justification"], MAX_SENTENCE_CHARS * 2);
      if (!long.values) return { ok: false, reason: long.reason };
      return {
        ok: true,
        call: { name, type: "chosen_idea", ideaId, justification: long.values.justification },
      };
    }
    default:
      return validateTestArtifactCall(args) ?? { ok: false, reason: "unsupported artifact type" };
  }
}
