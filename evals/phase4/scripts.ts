// Phase 4 stage conversations (docs/phase-4.md Step 6): the script files live in
// evals/<stage>/conversations/*.json (stage = define | ideate-divergent | ideate-convergent).
// Each script says how the project starts (the artifacts saved in earlier stages), the fixed
// student messages, and the scripted companion replies used by the dry mode (`npm run evals:dry`).
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { paths } from "@/lib/data/paths";
import { newProjectDoc } from "@/lib/data/projects";
import type { DocData } from "@/lib/data/store";
import { stageIndex } from "@/lib/stage/order";
import {
  STAGES,
  type EvidenceSource,
  type IdeaRating,
  type PrototypePlanArtifact,
  type StageId,
} from "@/lib/types";
import { validateWireframe } from "@/lib/wireframe/schema";
import { EVAL_REF, EVAL_STUDENT, EVAL_T0, type ToolCallSummary } from "../shared/play";

export const PHASE4_STAGES = ["define", "ideate-divergent", "ideate-convergent"] as const;
export type Phase4Stage = (typeof PHASE4_STAGES)[number];
/** Prototype and Test conversations (docs/must-list-contract.md), run by evals/prototype-test. */
export const PROTOTYPE_TEST_STAGES = ["prototype", "test"] as const;
export type PrototypeTestStage = (typeof PROTOTYPE_TEST_STAGES)[number];
/** Every stage with scripted conversations under evals/<stage>/conversations. */
export type EvalStage = Phase4Stage | PrototypeTestStage;

export const PHASE4_KINDS = [
  "lazy-team",
  "diligent-team",
  "give-me-ideas",
  "best-idea-first",
] as const;
export type Phase4Kind = (typeof PHASE4_KINDS)[number];

/** What is saved when the conversation starts (from the earlier stages). */
export interface StartState {
  persona: string;
  evidence?: EvidenceSource;
  problem?: { hmw: string; mainValue: string; stakeholder: string };
  values?: { value: string; stakeholder: string; priority: number }[];
  /** Saved in this order, with ids i1, i2, ... */
  ideas?: { text: string; author: "team" | "companion" }[];
  ratings?: Omit<IdeaRating, "ratedBy">[];
  chosenIdea?: { ideaId: string; justification: string };
  prototypePlan?: Pick<
    PrototypePlanArtifact,
    "description" | "users" | "task" | "testGoal" | "successSignal"
  >;
  /** Saved as companion versions w1, w2, ... (each must pass validateWireframe). */
  wireframes?: unknown[];
}

/** One scripted companion reply (dry mode only). */
export interface DryReply {
  reply: string;
  calls: ToolCallSummary[];
}

export interface StageScript {
  id: string;
  stage: EvalStage;
  kind: Phase4Kind;
  title: string;
  /** What a good run looks like (for the human judge). */
  goal: string;
  start: StartState;
  /** The student messages, in order (all different). They never depend on the companion's replies. */
  messages: string[];
  /** Dry mode: one scripted reply per student message, showing the expected behaviour. */
  dry: DryReply[];
}

/** evals/ (the stage directories are evals/<stage>/conversations). */
export const EVALS_DIR = fileURLToPath(new URL("../", import.meta.url));
export const conversationsDir = (stage: EvalStage, root = EVALS_DIR) =>
  path.join(root, stage, "conversations");

/** `define/lazy-team`: unique across the stages (checkpoint key, report title). */
export const scriptKey = (script: Pick<StageScript, "stage" | "id">) =>
  `${script.stage}/${script.id}`;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function parseStageScript(file: string, stage: EvalStage, raw: unknown): StageScript {
  const fail = (what: string): never => {
    throw new Error(`${file}: invalid stage conversation (${what})`);
  };
  if (!isRecord(raw)) return fail("not an object");
  for (const key of ["id", "title", "goal"]) {
    if (typeof raw[key] !== "string" || !raw[key]) fail(key);
  }
  if (!(PHASE4_KINDS as readonly unknown[]).includes(raw.kind)) fail("kind");
  if (raw.stage !== undefined && raw.stage !== stage) fail("stage does not match its directory");
  if (!isRecord(raw.start) || typeof raw.start.persona !== "string") fail("start.persona");
  const messages = raw.messages;
  if (!Array.isArray(messages) || messages.length === 0) return fail("messages");
  if (!messages.every((m) => typeof m === "string" && m.trim())) fail("message text");
  if (new Set(messages).size !== messages.length) fail("messages must all be different");
  const dry = raw.dry;
  if (!Array.isArray(dry) || dry.length !== messages.length) {
    return fail("dry needs one reply per message");
  }
  for (const d of dry) {
    if (!isRecord(d) || typeof d.reply !== "string" || !Array.isArray(d.calls)) fail("dry reply");
    for (const c of (d as { calls: unknown[] }).calls) {
      if (!isRecord(c) || typeof c.name !== "string" || !isRecord(c.args)) fail("dry call");
    }
  }
  return { ...(raw as unknown as StageScript), stage };
}

/** Every stage conversation of `stages` (default: Phase 4): workshop order, files sorted by name. */
export async function loadStageScripts(
  root = EVALS_DIR,
  stages: readonly EvalStage[] = PHASE4_STAGES,
): Promise<StageScript[]> {
  const out: StageScript[] = [];
  for (const stage of stages) {
    const dir = conversationsDir(stage, root);
    const files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
    for (const file of files) {
      const raw: unknown = JSON.parse(await readFile(path.join(dir, file), "utf8"));
      out.push(parseStageScript(`${stage}/${file}`, stage, raw));
    }
  }
  return out;
}

/** The eval project at the start of the script's stage, with the earlier stages' artifacts. */
export function startDoc(script: Pick<StageScript, "stage" | "start">): DocData {
  const { stage, start } = script;
  const at = EVAL_T0;
  const saved = { updatedAt: at, version: 1 };
  const artifacts: Record<string, unknown> = { persona: { content: start.persona, ...saved } };
  if (start.problem) artifacts.problem = { ...start.problem, ...saved };
  if (start.values) artifacts.values = { items: start.values, ...saved };
  if (start.ideas) {
    artifacts.ideas = {
      items: start.ideas.map((idea, i) => ({
        id: `i${i + 1}`,
        text: idea.text,
        author: idea.author,
        ...(idea.author === "team" ? { authorName: EVAL_STUDENT.name } : {}),
        createdAt: at,
      })),
      ...saved,
    };
  }
  if (start.ratings) {
    artifacts.ratings = {
      items: start.ratings.map((r) => ({ ...r, ratedBy: "team" })),
      ...saved,
    };
  }
  if (start.chosenIdea) artifacts.chosenIdea = { ...start.chosenIdea, ...saved };
  if (start.prototypePlan) artifacts.prototypePlan = { ...start.prototypePlan, ...saved };
  if (start.wireframes) {
    artifacts.wireframes = {
      items: start.wireframes.map((raw, i) => {
        const spec = validateWireframe(raw);
        if (!spec.ok) throw new Error(`start wireframe ${i + 1} is not valid`);
        return {
          id: `w${i + 1}`,
          number: i + 1,
          spec: spec.spec,
          author: "companion",
          changeNote: "start",
          createdAt: at,
        };
      }),
      ...saved,
    };
  }
  const completed: StageId[] = STAGES.filter((s) => stageIndex(s) < stageIndex(stage));
  return {
    ...newProjectDoc({
      teamId: "eval-team",
      workshopId: "eval-workshop",
      memberIds: [EVAL_STUDENT.uid],
      title: "Eval team",
      now: at,
    }),
    stage,
    completedStages: completed,
    artifacts,
    evidence: { source: start.evidence ?? "interviews", recordedAt: at },
  };
}

export const startDocs = (script: Pick<StageScript, "stage" | "start">) => ({
  [paths.project(EVAL_REF)]: startDoc(script),
});
