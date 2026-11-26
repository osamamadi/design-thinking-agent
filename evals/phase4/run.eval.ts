// Phase 4 stage conversations (Define, Ideate-Divergent, Ideate-Convergent), one model call per
// student message through the real chat turn and the real prompt files.
// `npm run evals:dry` (with every other eval): the scripted replies of each conversation file.
// `npm run evals:phase4` (ONLY these conversations, real Gemini): one call every ~10 s, STOPS at
// the first quota error, saves every played turn to evals/reports/phase4-checkpoint.json and
// resumes from it with the same command; writes the full report to evals/reports/phase4-gemini.txt.
// Only picked up by vitest.evals.config.ts, never by `npm test`.
import { expect, it } from "vitest";
import { withCircuitBreaker } from "@/lib/gemini/breaker";
import { createGeminiProvider } from "@/lib/gemini/gemini";
import { buildSystemPrompt } from "@/lib/prompt";
import { wait } from "../shared/play";
import {
  CHECKPOINT_FILE,
  readCheckpoint,
  REPORT_FILE,
  stopNotice,
  writeCheckpoint,
  writeReport,
} from "./checkpoint";
import { formatStageReport } from "./report";
import { dryStageProvider, runStageConversation, throttled, type StageResult } from "./run";
import { loadStageScripts, scriptKey } from "./scripts";

const dry = process.env.EVALS_DRY === "1";
/** Free tier: one Gemini call every ~10 s. */
const CALL_GAP_MS = 10_000;

it("phase 4 stage conversation evals", async () => {
  const scripts = await loadStageScripts();

  if (dry) {
    const results: StageResult[] = [];
    for (const script of scripts) {
      results.push(
        await runStageConversation(script, {
          provider: dryStageProvider(script),
          systemPrompt: buildSystemPrompt,
        }),
      );
    }
    process.stdout.write(`\n${formatStageReport(results, "dry")}\n`);
    // The scripted replies show the expected behaviour, so every verdict must pass.
    expect(results.filter((r) => !r.verdict.pass).map((r) => scriptKey(r.script))).toEqual([]);
    return;
  }

  if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL) {
    throw new Error("GEMINI_API_KEY and GEMINI_MODEL must be set (in .env.local) to run evals.");
  }
  // The runner already stops at the first quota error; the breaker is a second guard so no call
  // can follow a 429 within 30 minutes even if a turn is retried.
  const guarded = withCircuitBreaker(createGeminiProvider(), { openMs: 30 * 60_000 });
  const gemini = throttled(guarded, {
    gapMs: CALL_GAP_MS,
    now: Date.now,
    sleep: wait,
  });
  const checkpoint = await readCheckpoint();
  const results: StageResult[] = [];
  let notice: string | null = null;
  for (const script of scripts) {
    const key = scriptKey(script);
    const result = await runStageConversation(script, {
      provider: gemini,
      systemPrompt: buildSystemPrompt,
      recorded: checkpoint.conversations[key] ?? [],
      stopOnQuota: true,
      onRecorded: async (turn) => {
        checkpoint.conversations[key] = [...(checkpoint.conversations[key] ?? []), turn];
        await writeCheckpoint(checkpoint);
      },
    });
    results.push(result);
    if (result.stopped) {
      notice = stopNotice(key, result.stopped.turn, result.stopped.error);
      break;
    }
  }

  const replayed = results.reduce((sum, r) => sum + r.replayed, 0);
  const footer = [
    notice ?? `Run complete: ${results.length} of ${scripts.length} conversations played.`,
    replayed
      ? `${replayed} turn(s) were replayed from ${CHECKPOINT_FILE} without calling Gemini; delete that file for a fresh run.`
      : "",
    `Full report: ${REPORT_FILE}`,
  ]
    .filter(Boolean)
    .join("\n");
  const report = `${formatStageReport(results, "gemini")}\n${footer}\n`;
  await writeReport(report);
  process.stdout.write(`\n${report}`);
  // The verdicts are in the report (a human judges the replies); a quota stop fails the run.
  expect(notice, notice ?? "").toBeNull();
});
