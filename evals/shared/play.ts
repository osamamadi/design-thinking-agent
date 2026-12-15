// Replays scripted student messages turn by turn through the real chat turn
// (src/lib/chat/turn.ts) on ONE in-memory store, so the state (answered questions, saved
// artifacts, pending transition) carries over from turn to turn exactly as in production.
// Shared by the Empathy conversations (evals/empathy) and the Phase 4 stage conversations
// (evals/phase4). The student messages are fixed; only the companion's replies come from the model.
import type { ModelReply } from "@/lib/agent/reply";
import { collect, deltaText } from "@/lib/chat/turn-test-utils";
import { startChatTurn } from "@/lib/chat/turn";
import { toProject } from "@/lib/data/convert";
import type { MemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import type { ModelProvider } from "@/lib/gemini/types";
import type { PromptState } from "@/lib/prompt/state";
import type { Project } from "@/lib/types";

/** The single student of every eval (a team of one). Contract: single-student evals use "Dana". */
export const EVAL_STUDENT = { uid: "eval-user", name: "Dana" };
export const EVAL_REF = { projectId: "eval-project" };
export const EVAL_T0 = 1_700_000_000_000;

export interface ToolCallSummary {
  name: string;
  args: Record<string, unknown>;
}

export interface IgnoredCall {
  name: string;
  reason: string;
}

/** One played turn, before any eval-specific checks. */
export interface PlayedTurn {
  turn: number;
  student: string;
  reply: string;
  /** Tool calls the model made (before the server validated them). */
  toolCalls: ToolCallSummary[];
  /** Tool calls the server refused, with the reason. */
  ignored: IgnoredCall[];
  error: string | null;
  promptState: PromptState | null;
  after: Project | null;
  providerCalls: number;
  /** How many times the same message was re-sent after a transient model error (rate limit). */
  resends: number;
}

/** Pacing for a real (rate-limited) model: a pause between turns and waits before re-sending a failed turn. */
export interface Pacing {
  pauseMs: number;
  /** One wait per re-send of a turn that failed with a transient model error. */
  retryWaitsMs: number[];
  sleep: (ms: number) => Promise<void>;
}

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
export const NO_PACING: Pacing = { pauseMs: 0, retryWaitsMs: [], sleep: wait };
export const REAL_PACING: Pacing = {
  pauseMs: 4_000,
  retryWaitsMs: [20_000, 40_000, 60_000],
  sleep: wait,
};
/**
 * Errors worth re-sending the same message for (the server saved no reply, so a resend is safe).
 * NOT `rate_limited`: a quota error is final for the run. Re-sending it made every failed turn cost
 * about 8 Gemini calls (1 + 3 resends, 2 calls each), all of them 429s that count on the usage page.
 */
export const RETRYABLE_ERRORS = new Set(["model_unavailable"]);

export interface PlayOptions {
  store: MemoryStore;
  /** The provider, or one per turn (0-based index; e.g. replayed turns, then the live model). */
  provider: ModelProvider | ((index: number) => ModelProvider);
  systemPrompt: (state: PromptState) => Promise<string>;
  pacing?: Pacing;
  /** Start of the fake clock (ms). Default EVAL_T0. */
  clockStart?: number;
  /** Stop after a turn that failed with this error code (e.g. a quota error); later turns are not played. */
  stopOn?: (errorCode: string) => boolean;
  /** Called after each turn, before the next one starts (checkpoints). */
  onTurn?: (turn: PlayedTurn) => void | Promise<void>;
}

export interface Played {
  turns: PlayedTurn[];
  /** The turn the run stopped at (it is included in `turns`), or null when every turn was played. */
  stopped: { turn: number; error: string } | null;
}

/** Plays every message in order as one turn each. */
export async function playTurns(
  messages: readonly string[],
  options: PlayOptions,
): Promise<Played> {
  const { store } = options;
  const pacing = options.pacing ?? NO_PACING;
  const providerFor = (index: number) =>
    typeof options.provider === "function" ? options.provider(index) : options.provider;
  let clock = options.clockStart ?? EVAL_T0;
  const turns: PlayedTurn[] = [];

  /** One attempt at one turn (a resend uses the same message id, which the server treats as the same message). */
  const play = async (index: number, student: string) => {
    const base = providerFor(index);
    let providerCalls = 0;
    const provider: ModelProvider = {
      name: base.name,
      stream(request) {
        providerCalls++;
        return base.stream(request);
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
        // Production behaviour: ONE model call per message (a tools-only reply gets a fixed question).
        toolFollowUp: false,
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
          projectId: EVAL_REF.projectId,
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

  for (const [index, student] of messages.entries()) {
    if (index > 0 && pacing.pauseMs > 0) await pacing.sleep(pacing.pauseMs);
    let played = await play(index, student);
    let providerCalls = played.providerCalls;
    let resends = 0;
    const errorCode = () => {
      const e = played.events.find((ev) => ev.type === "error");
      return e?.type === "error" ? e.code : null;
    };
    while (
      errorCode() !== null &&
      RETRYABLE_ERRORS.has(errorCode() ?? "") &&
      !options.stopOn?.(errorCode() ?? "") &&
      resends < pacing.retryWaitsMs.length
    ) {
      await pacing.sleep(pacing.retryWaitsMs[resends]);
      resends++;
      played = await play(index, student);
      providerCalls += played.providerCalls;
    }
    const { events, modelReply, promptState, ignored } = played;
    const error = errorCode();
    const data = store.dump()[paths.project(EVAL_REF)];
    const turn: PlayedTurn = {
      turn: index + 1,
      student,
      reply: modelReply?.text ?? deltaText(events),
      toolCalls: (modelReply?.toolCalls ?? []).map((c) => ({ name: c.name, args: c.args })),
      ignored,
      error,
      promptState,
      after: data ? toProject(EVAL_REF.projectId, data) : null,
      providerCalls,
      resends,
    };
    turns.push(turn);
    if (error && options.stopOn?.(error)) return { turns, stopped: { turn: turn.turn, error } };
    await options.onTurn?.(turn);
  }
  return { turns, stopped: null };
}
