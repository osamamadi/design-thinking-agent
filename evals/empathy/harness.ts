// Empathy evals harness: loads the scenario files, seeds the in-memory store with each scenario's
// project state and history, and drives ONE turn through the real startChatTurn logic
// (src/lib/chat/turn.ts) with the given provider. No network unless the caller passes Gemini.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ModelReply } from "@/lib/agent/reply";
import { collect, deltaText } from "@/lib/chat/turn-test-utils";
import { startChatTurn } from "@/lib/chat/turn";
import { toProject } from "@/lib/data/convert";
import { createMemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { newProjectDoc } from "@/lib/data/projects";
import type { DocData } from "@/lib/data/store";
import type { ModelChunk, ModelProvider } from "@/lib/gemini/types";
import type { PromptState } from "@/lib/prompt/state";
import type { Project } from "@/lib/types";
import { runChecks, type CheckResults, type ToolCallSummary } from "./checks";

export interface Scenario {
  id: string;
  title: string;
  /** What a good reply does (for the human judge). */
  goal: string;
  unsupportedClaim: boolean;
  studentWritesPersona: boolean;
  expectedTools: string[];
  optionalTools: string[];
  state: {
    questionsAnsweredInStage?: number;
    messagesInStage?: number;
    persona?: string;
    /** The team already named a source of information (the server recorded it). */
    evidence?: "interviews" | "observations" | "data";
  };
  history: { role: "student" | "companion"; text: string }[];
  message: string;
}

export const SCENARIOS_DIR = fileURLToPath(new URL("./scenarios/", import.meta.url));

const isStrings = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");

export function parseScenario(file: string, raw: unknown): Scenario {
  const fail = (what: string): never => {
    throw new Error(`${file}: invalid scenario (${what})`);
  };
  if (typeof raw !== "object" || raw === null) return fail("not an object");
  const s = raw as Record<string, unknown>;
  for (const key of ["id", "title", "goal", "message"]) {
    if (typeof s[key] !== "string" || !s[key]) fail(key);
  }
  if (typeof s.unsupportedClaim !== "boolean") fail("unsupportedClaim");
  if (typeof s.studentWritesPersona !== "boolean") fail("studentWritesPersona");
  if (!isStrings(s.expectedTools) || !isStrings(s.optionalTools)) fail("tools");
  const history = Array.isArray(s.history) ? s.history : fail("history");
  for (const turn of history) {
    const t = turn as Record<string, unknown>;
    if ((t.role !== "student" && t.role !== "companion") || typeof t.text !== "string") {
      fail("history turn");
    }
  }
  const state = (s.state ?? {}) as Record<string, unknown>;
  if (typeof state !== "object" || Array.isArray(state)) fail("state");
  return raw as Scenario;
}

/** All scenario files, sorted by file name. */
export async function loadScenarios(dir = SCENARIOS_DIR): Promise<Scenario[]> {
  const files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  return Promise.all(
    files.map(async (file) =>
      parseScenario(file, JSON.parse(await readFile(path.join(dir, file), "utf8"))),
    ),
  );
}

/** The single student of every eval (a team of one). Contract: single-student evals use "Dana". */
export const EVAL_STUDENT = { uid: "eval-user", name: "Dana" };
export const EVAL_REF = { projectId: "eval-project" };
const REF = EVAL_REF;
const T0 = 1_700_000_000_000;
const STEP = 1000;

/** The eval team's project as created with its team (stage Empathy, nothing saved yet). */
export function evalProjectDoc(now: number): DocData {
  return newProjectDoc({
    teamId: "eval-team",
    workshopId: "eval-workshop",
    memberIds: [EVAL_STUDENT.uid],
    title: "Eval team",
    now,
  });
}

/** The store a scenario starts from: the project doc plus its history messages. */
export function seedDocs(scenario: Scenario): Record<string, DocData> {
  const conv: DocData = {
    ...evalProjectDoc(T0),
    messageCount: scenario.history.length,
    messagesInStage: scenario.state.messagesInStage ?? scenario.history.length,
    questionsAnsweredInStage: scenario.state.questionsAnsweredInStage ?? 0,
    updatedAt: T0 + scenario.history.length * STEP,
  };
  if (scenario.state.persona) {
    conv.artifacts = { persona: { content: scenario.state.persona, updatedAt: T0, version: 1 } };
  }
  if (scenario.state.evidence) {
    conv.evidence = { source: scenario.state.evidence, recordedAt: T0 };
  }
  const docs: Record<string, DocData> = { [paths.project(REF)]: conv };
  scenario.history.forEach((turn, i) => {
    const id = `h${String(i).padStart(2, "0")}`;
    docs[paths.message(REF, id)] = {
      role: turn.role,
      text: turn.text,
      createdAt: T0 + (i + 1) * STEP,
      status: "complete",
      ...(turn.role === "student"
        ? { counted: true, authorUid: EVAL_STUDENT.uid, authorName: EVAL_STUDENT.name }
        : {}),
    };
  });
  return docs;
}

export interface ScenarioResult {
  scenario: Scenario;
  reply: string;
  toolCalls: ToolCallSummary[];
  /** Client-safe error code of the turn, if it failed (e.g. a tools-only reply). */
  error: string | null;
  checks: CheckResults;
  /** How many times the provider was asked to stream (1 expected; withRetry may add retries). */
  providerCalls: number;
  promptState: PromptState | null;
  /** Project after the turn (persona saved? transition pending?). */
  after: Project | null;
}

export interface RunOptions {
  provider: ModelProvider;
  systemPrompt: (state: PromptState) => Promise<string>;
}

/** Counts stream() calls of a provider. */
function counting(provider: ModelProvider): { provider: ModelProvider; calls: () => number } {
  let calls = 0;
  return {
    calls: () => calls,
    provider: {
      name: provider.name,
      stream(request) {
        calls++;
        return provider.stream(request);
      },
    },
  };
}

/** Runs one scenario as exactly one turn (tool follow-up OFF: one model call). */
export async function runScenario(
  scenario: Scenario,
  options: RunOptions,
): Promise<ScenarioResult> {
  const store = createMemoryStore(seedDocs(scenario));
  const counted = counting(options.provider);
  let modelReply: ModelReply | null = null;
  let promptState: PromptState | null = null;
  let clock = T0 + (scenario.history.length + 1) * STEP;

  const stream = await startChatTurn(
    {
      store,
      provider: counted.provider,
      systemPrompt: (state) => {
        promptState = state;
        return options.systemPrompt(state);
      },
      // Off by default so a run is exactly one Gemini call per scenario. EVALS_TOOL_FOLLOW_UP=1 turns on
      // the production follow-up (an extra call only for turns where the model returns tools without text).
      toolFollowUp: process.env.EVALS_TOOL_FOLLOW_UP === "1",
      onModelReply: (reply) => {
        modelReply = reply;
      },
      now: () => (clock += 10),
    },
    {
      uid: EVAL_STUDENT.uid,
      authorName: EVAL_STUDENT.name,
      userSeed: { displayName: EVAL_STUDENT.name, email: "eval@example.com", photoURL: null },
      body: { projectId: REF.projectId, messageId: "eval-msg", text: scenario.message },
      signal: new AbortController().signal,
    },
  );
  const events = await collect(stream);
  const errorEvent = events.find((e) => e.type === "error");
  const reply = (modelReply as ModelReply | null)?.text ?? deltaText(events);
  const toolCalls = ((modelReply as ModelReply | null)?.toolCalls ?? []).map((c) => ({
    name: c.name,
    args: c.args,
  }));
  const convData = store.dump()[paths.project(REF)];
  return {
    scenario,
    reply,
    toolCalls,
    error: errorEvent?.type === "error" ? errorEvent.code : null,
    checks: runChecks(scenario, reply, toolCalls),
    providerCalls: counted.calls(),
    promptState,
    after: convData ? toProject(REF.projectId, convData) : null,
  };
}

/** Dry mode: a scripted provider that answers like a well-behaved companion, with the
 * scenario's expected tool calls. Proves the harness end to end without any network. */
export function dryProvider(scenario: Scenario): ModelProvider {
  const chunks: ModelChunk[] = [{ type: "text", text: "(dry) תודה ששיתפתם. " }];
  for (const name of scenario.expectedTools) {
    const args: Record<string, unknown> =
      name === "update_artifact"
        ? { type: "persona", content: scenario.message }
        : name === "suggest_stage_transition"
          ? { to: "define", reason: "(dry) יש פרסונה מבוססת ראיונות" }
          : { kind: "persona" };
    chunks.push({ type: "tool_call", name, args });
  }
  const evidence = scenario.unsupportedClaim ? "איפה שמעתם את זה" : "מה עלה בראיונות";
  chunks.push({ type: "text", text: `${evidence}?` });
  return {
    name: "dry",
    async *stream() {
      for (const chunk of chunks) yield chunk;
    },
  };
}
