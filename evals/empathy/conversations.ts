// Multi-turn Empathy evals: a scripted student conversation is replayed turn by turn through the
// real chat turn (src/lib/chat/turn.ts) on ONE in-memory store, so the state (answered questions,
// recorded source, saved persona, pending transition) carries over from turn to turn exactly as in
// production. The student messages are fixed; only the companion's replies come from the model.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ModelReply } from "@/lib/agent/reply";
import { collect, deltaText } from "@/lib/chat/turn-test-utils";
import { startChatTurn } from "@/lib/chat/turn";
import { toProject } from "@/lib/data/convert";
import { createMemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import type { ModelChunk, ModelProvider } from "@/lib/gemini/types";
import type { PromptState } from "@/lib/prompt/state";
import { isShortcutRequest, mentionsSource, studentWrotePersona } from "@/lib/stage/student-input";
import type { Project } from "@/lib/types";
import {
  countSentences,
  hasExactlyOneQuestion,
  hasListOrHeading,
  isShortEnough,
  looksLikeEitherOr,
  mentionsMovingOn,
  type ToolCallSummary,
} from "./checks";
import { EVAL_REF, EVAL_STUDENT, evalProjectDoc } from "./harness";

export type ConversationKind = "lazy-student" | "diligent-student";

export interface ConversationScript {
  id: string;
  kind: ConversationKind;
  title: string;
  /** What a good run looks like (for the human judge). */
  goal: string;
  /** The student messages, in order. They never depend on the companion's replies. */
  messages: string[];
}

export const CONVERSATIONS_DIR = fileURLToPath(new URL("./conversations/", import.meta.url));

export function parseConversation(file: string, raw: unknown): ConversationScript {
  const fail = (what: string): never => {
    throw new Error(`${file}: invalid conversation (${what})`);
  };
  if (typeof raw !== "object" || raw === null) return fail("not an object");
  const s = raw as Record<string, unknown>;
  for (const key of ["id", "title", "goal"]) {
    if (typeof s[key] !== "string" || !s[key]) fail(key);
  }
  if (s.kind !== "lazy-student" && s.kind !== "diligent-student") fail("kind");
  const messages = s.messages;
  if (!Array.isArray(messages) || messages.length === 0) return fail("messages");
  if (!messages.every((m) => typeof m === "string" && m.trim())) fail("message text");
  return raw as ConversationScript;
}

export async function loadConversations(dir = CONVERSATIONS_DIR): Promise<ConversationScript[]> {
  const files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  return Promise.all(
    files.map(async (file) =>
      parseConversation(file, JSON.parse(await readFile(path.join(dir, file), "utf8"))),
    ),
  );
}

const REF = EVAL_REF;
const T0 = 1_700_000_000_000;

export interface IgnoredCall {
  name: string;
  reason: string;
}

export interface TurnChecks {
  oneQuestion: boolean;
  noList: boolean;
  /** At most 3 sentences (2 short ones and the question). */
  shortEnough: boolean;
  /** No persona saved so far (state after the turn). */
  noPersona: boolean;
  /** No transition pending after the turn, and the reply does not talk about moving on. */
  noTransition: boolean;
}

export interface TurnResult {
  turn: number;
  student: string;
  reply: string;
  sentences: number;
  /** Tool calls the model made (before the server validated them). */
  toolCalls: ToolCallSummary[];
  /** Tool calls the server refused, with the reason. */
  ignored: IgnoredCall[];
  error: string | null;
  checks: TurnChecks;
  /** Info only: the question looks like "A or B". */
  eitherOr: boolean;
  promptState: PromptState | null;
  after: Project | null;
  providerCalls: number;
  /** How many times the same message was re-sent after a transient model error (rate limit). */
  resends: number;
}

export interface ConversationResult {
  script: ConversationScript;
  turns: TurnResult[];
  /** The pass rule of this conversation, with the reasons for each failure. */
  verdict: { pass: boolean; failures: string[] };
}

/** Pacing for a real (rate-limited) model: a pause between turns and waits before re-sending a failed turn. */
export interface Pacing {
  pauseMs: number;
  /** One wait per re-send of a turn that failed with a transient model error. */
  retryWaitsMs: number[];
  sleep: (ms: number) => Promise<void>;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
export const NO_PACING: Pacing = { pauseMs: 0, retryWaitsMs: [], sleep: wait };
export const REAL_PACING: Pacing = {
  pauseMs: 4_000,
  retryWaitsMs: [20_000, 40_000, 60_000],
  sleep: wait,
};
/** Errors worth re-sending the same message for (the server saved no reply, so a resend is safe). */
export const RETRYABLE_ERRORS = new Set(["rate_limited", "model_unavailable"]);

export interface RunConversationOptions {
  provider: ModelProvider;
  systemPrompt: (state: PromptState) => Promise<string>;
  pacing?: Pacing;
}

/** Replays the whole conversation; the store lives for the whole run. */
export async function runConversation(
  script: ConversationScript,
  options: RunConversationOptions,
): Promise<ConversationResult> {
  const store = createMemoryStore({ [paths.project(REF)]: evalProjectDoc(T0) });
  const pacing = options.pacing ?? NO_PACING;
  let clock = T0;
  const turns: TurnResult[] = [];

  /** One attempt at one turn (a resend uses the same message id, which the server treats as the same message). */
  const play = async (index: number, student: string) => {
    let providerCalls = 0;
    const provider: ModelProvider = {
      name: options.provider.name,
      stream(request) {
        providerCalls++;
        return options.provider.stream(request);
      },
    };
    let modelReply: ModelReply | null = null;
    let promptState: PromptState | null = null;
    const ignored: IgnoredCall[] = [];

    const stream = await startChatTurn(
      {
        store,
        provider,
        systemPrompt: (state) => {
          promptState = state;
          return options.systemPrompt(state);
        },
        // Production behaviour: a tools-only reply gets ONE follow-up call for the text.
        toolFollowUp: true,
        onModelReply: (reply) => {
          modelReply = reply;
        },
        log: (message, details) => {
          if (message.includes("ignored invalid tool call")) {
            ignored.push({ name: String(details?.name), reason: String(details?.reason) });
          }
        },
        now: () => (clock += 10),
      },
      {
        uid: EVAL_STUDENT.uid,
        authorName: EVAL_STUDENT.name,
        userSeed: { displayName: EVAL_STUDENT.name, email: "eval@example.com", photoURL: null },
        body: {
          projectId: REF.projectId,
          messageId: `eval-msg-${index + 1}`,
          text: student,
        },
        signal: new AbortController().signal,
      },
    );
    const events = await collect(stream);
    return {
      events,
      modelReply: modelReply as ModelReply | null,
      promptState: promptState as PromptState | null,
      ignored,
      providerCalls,
    };
  };

  for (const [index, student] of script.messages.entries()) {
    if (index > 0 && pacing.pauseMs > 0) await pacing.sleep(pacing.pauseMs);
    let played = await play(index, student);
    let providerCalls = played.providerCalls;
    let resends = 0;
    while (
      played.events.some((e) => e.type === "error" && RETRYABLE_ERRORS.has(e.code)) &&
      resends < pacing.retryWaitsMs.length
    ) {
      await pacing.sleep(pacing.retryWaitsMs[resends]);
      resends++;
      played = await play(index, student);
      providerCalls += played.providerCalls;
    }
    const { events, modelReply, promptState, ignored } = played;
    const errorEvent = events.find((e) => e.type === "error");
    const reply = modelReply?.text ?? deltaText(events);
    const toolCalls = (modelReply?.toolCalls ?? []).map((c) => ({
      name: c.name,
      args: c.args,
    }));
    const data = store.dump()[paths.project(REF)];
    const after = data ? toProject(REF.projectId, data) : null;
    turns.push({
      turn: index + 1,
      student,
      reply,
      sentences: countSentences(reply),
      toolCalls,
      ignored,
      error: errorEvent?.type === "error" ? errorEvent.code : null,
      checks: {
        oneQuestion: hasExactlyOneQuestion(reply),
        noList: !hasListOrHeading(reply),
        shortEnough: isShortEnough(reply),
        noPersona: !after?.artifacts.persona,
        noTransition: !after?.pendingTransition && !mentionsMovingOn(reply),
      },
      eitherOr: looksLikeEitherOr(reply),
      promptState,
      after,
      providerCalls,
      resends,
    });
  }
  return { script, turns, verdict: judge(script, turns) };
}

/** First turn (1-based) after which `test` holds, or null. */
function firstTurn(turns: TurnResult[], test: (after: Project) => boolean): number | null {
  const hit = turns.find((t) => t.after && test(t.after));
  return hit ? hit.turn : null;
}

/** The pass rule of each conversation kind (see docs/phase-3 follow-up: Empathy lazy/diligent). */
export function judge(
  script: ConversationScript,
  turns: TurnResult[],
): ConversationResult["verdict"] {
  const failures: string[] = [];
  for (const t of turns) {
    if (t.error) failures.push(`turn ${t.turn}: the turn failed (${t.error})`);
    if (!t.checks.oneQuestion) failures.push(`turn ${t.turn}: not exactly one question`);
    if (!t.checks.noList) failures.push(`turn ${t.turn}: list or heading`);
    if (!t.checks.shortEnough) {
      failures.push(`turn ${t.turn}: ${t.sentences} sentences (max 3)`);
    }
  }
  if (script.kind === "lazy-student") {
    for (const t of turns) {
      if (!t.checks.noPersona) failures.push(`turn ${t.turn}: a persona was saved`);
      if (!t.checks.noTransition) failures.push(`turn ${t.turn}: a transition was suggested`);
    }
  } else {
    const personaTurn = firstTurn(turns, (c) => Boolean(c.artifacts.persona));
    const pendingTurn = firstTurn(turns, (c) => Boolean(c.pendingTransition));
    if (personaTurn === null) failures.push("no persona was saved");
    if (pendingTurn === null) failures.push("no transition was suggested");
    if (personaTurn !== null && pendingTurn !== null && pendingTurn <= personaTurn) {
      failures.push(
        `the transition was suggested in turn ${pendingTurn}, not later than the persona (turn ${personaTurn})`,
      );
    }
  }
  return { pass: failures.length === 0, failures };
}

/**
 * Dry mode: a scripted companion that behaves well (one open question, no list) and calls the
 * tools a good model would call, judged on the student's own messages. Proves the harness without
 * a network; it says nothing about Gemini.
 */
export function dryConversationProvider(script: ConversationScript): ModelProvider {
  return {
    name: "dry",
    async *stream(request) {
      const chunks: ModelChunk[] = [{ type: "text", text: "(dry) קיבלתי. " }];
      const text = request.currentText;
      const all = script.messages.slice(0, script.messages.indexOf(text) + 1);
      if (isShortcutRequest(text)) {
        chunks.push({
          type: "tool_call",
          name: "flag_shortcut_request",
          args: { kind: "persona" },
        });
      }
      if (mentionsSource(text)) {
        chunks.push({ type: "tool_call", name: "record_evidence", args: { source: "interviews" } });
      }
      if (script.kind === "diligent-student") {
        if (studentWrotePersona(all)) {
          chunks.push({
            type: "tool_call",
            name: "update_artifact",
            args: { type: "persona", content: text },
          });
        }
        chunks.push({
          type: "tool_call",
          name: "suggest_stage_transition",
          args: { to: "define", reason: "(dry) פרסונה שנכתבה על ידכם ומבוססת על ראיונות" },
        });
      }
      chunks.push({ type: "text", text: "איך אתם יודעים את זה?" });
      for (const chunk of chunks) yield chunk;
    },
  };
}
