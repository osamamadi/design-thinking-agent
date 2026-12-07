// Runs one Phase 4 stage conversation through the real chat turn (evals/shared/play.ts), starting
// from the script's stage with the earlier stages' artifacts already saved. Providers: the dry
// script (no network), a replay of turns recorded in an earlier real run (resume after a quota
// stop, no network), and a throttle for the real model (one call every ~10 s).
import { toProject } from "@/lib/data/convert";
import { createMemoryStore } from "@/lib/data/memory-store";
import type { ModelChunk, ModelProvider } from "@/lib/gemini/types";
import type { PromptState } from "@/lib/prompt/state";
import type { Artifacts } from "@/lib/types";
import { EVAL_REF, EVAL_T0, NO_PACING, playTurns, type ToolCallSummary } from "../shared/play";
import { checkTurns, judgeStage, type StageTurn } from "./checks";
import { startDoc, startDocs, type StageScript } from "./scripts";

/** Quota / rate-limit errors stop a real run at once (the free tier must not be hammered). */
export const QUOTA_ERRORS = new Set(["rate_limited"]);

/** A turn as recorded by a real run (enough to replay it exactly). */
export interface RecordedTurn {
  student: string;
  reply: string;
  toolCalls: ToolCallSummary[];
}

export interface StageResult {
  script: StageScript;
  turns: StageTurn[];
  verdict: { pass: boolean; failures: string[] };
  /** Set when the run stopped on a quota error; the result is then partial. */
  stopped: { turn: number; error: string } | null;
  /** Turns replayed from the checkpoint (no model call). */
  replayed: number;
}

/** A provider that answers with fixed chunks (text first, then the tool calls). */
export function fixedProvider(
  name: string,
  reply: string,
  calls: ToolCallSummary[],
): ModelProvider {
  const chunks: ModelChunk[] = [
    ...(reply ? [{ type: "text" as const, text: reply }] : []),
    ...calls.map((c) => ({ type: "tool_call" as const, name: c.name, args: c.args })),
  ];
  return {
    name,
    async *stream() {
      for (const chunk of chunks) yield chunk;
    },
  };
}

/** Dry mode: the script's own reply for each turn (it shows the expected behaviour). */
export const dryStageProvider = (script: StageScript) => (index: number) =>
  fixedProvider("dry", script.dry[index].reply, script.dry[index].calls);

export interface Throttle {
  gapMs: number;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

/** At most one stream() call per `gapMs` (counted from the start of the previous call). */
export function throttled(provider: ModelProvider, throttle: Throttle): ModelProvider {
  let last: number | null = null;
  return {
    name: provider.name,
    async *stream(request) {
      if (last !== null) {
        const waitMs = last + throttle.gapMs - throttle.now();
        if (waitMs > 0) await throttle.sleep(waitMs);
      }
      last = throttle.now();
      yield* provider.stream(request);
    },
  };
}

export interface RunStageOptions {
  /** The live provider for turns that were not recorded yet. */
  provider: ModelProvider | ((index: number) => ModelProvider);
  systemPrompt: (state: PromptState) => Promise<string>;
  /** Turns recorded by an earlier run, replayed first without calling the model. */
  recorded?: readonly RecordedTurn[];
  /** Stop at the first quota error (real runs). */
  stopOnQuota?: boolean;
  /** Called after every LIVE turn that did not stop the run (checkpoints). */
  onRecorded?: (turn: RecordedTurn, index: number) => void | Promise<void>;
  /** The verdict of the conversation (default: the Phase 4 rules, judgeStage). */
  judge?: (
    script: StageScript,
    turns: StageTurn[],
    start: Artifacts,
  ) => { pass: boolean; failures: string[] };
}

export const startArtifacts = (script: StageScript): Artifacts =>
  toProject(EVAL_REF.projectId, startDoc(script)).artifacts;

export async function runStageConversation(
  script: StageScript,
  options: RunStageOptions,
): Promise<StageResult> {
  const recorded = options.recorded ?? [];
  recorded.forEach((r, i) => {
    if (r.student !== script.messages[i]) {
      throw new Error(`${script.id}: the checkpoint does not match turn ${i + 1}; delete it`);
    }
  });
  const live = (index: number) =>
    typeof options.provider === "function" ? options.provider(index) : options.provider;
  const store = createMemoryStore(startDocs(script));
  const { turns, stopped } = await playTurns(script.messages, {
    store,
    provider: (index) =>
      index < recorded.length
        ? fixedProvider("replay", recorded[index].reply, recorded[index].toolCalls)
        : live(index),
    systemPrompt: options.systemPrompt,
    pacing: NO_PACING,
    clockStart: EVAL_T0,
    stopOn: options.stopOnQuota ? (code) => QUOTA_ERRORS.has(code) : undefined,
    onTurn: async (t) => {
      const index = t.turn - 1;
      if (index < recorded.length) return;
      await options.onRecorded?.(
        { student: t.student, reply: t.reply, toolCalls: t.toolCalls },
        index,
      );
    },
  });
  const start = startArtifacts(script);
  const checked = checkTurns(script, turns, start);
  const verdict = stopped
    ? { pass: false, failures: [`stopped at turn ${stopped.turn} (${stopped.error})`] }
    : (options.judge ?? judgeStage)(script, checked, start);
  return {
    script,
    turns: checked,
    verdict,
    stopped,
    replayed: Math.min(recorded.length, turns.length),
  };
}
