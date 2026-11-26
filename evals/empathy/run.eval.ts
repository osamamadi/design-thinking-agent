// `npm run evals`: runs the 8 single-turn Empathy scenarios (ONE model call each) and the multi-turn
// conversations (lazy-student, diligent-student: one call per student message, state carried over)
// through the real chat turn, the real prompt files and the real Gemini provider, sequentially,
// then prints the reports.
// `npm run evals:dry` uses a scripted provider instead (no network, no key needed).
// Only picked up by vitest.evals.config.ts, never by `npm test`.
import { expect, it } from "vitest";
import { withCircuitBreaker } from "@/lib/gemini/breaker";
import { createGeminiProvider } from "@/lib/gemini/gemini";
import type { ModelProvider } from "@/lib/gemini/types";
import { buildSystemPrompt } from "@/lib/prompt";
import { formatConversationReport } from "./conversation-report";
import {
  dryConversationProvider,
  loadConversations,
  NO_PACING,
  REAL_PACING,
  RETRYABLE_ERRORS,
  runConversation,
  type ConversationResult,
} from "./conversations";
import { dryProvider, loadScenarios, runScenario, type ScenarioResult } from "./harness";
import { formatReport } from "./report";

const dry = process.env.EVALS_DRY === "1";
// The real model is rate limited: pause between calls and re-send a turn that hit the limit.
const pacing = dry ? NO_PACING : REAL_PACING;

function geminiOrNull(): ModelProvider | null {
  if (dry) return null;
  if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL) {
    throw new Error("GEMINI_API_KEY and GEMINI_MODEL must be set (in .env.local) to run evals.");
  }
  // After the first 429 nothing more is sent to Gemini for the rest of the run (30 min window).
  return withCircuitBreaker(createGeminiProvider(), {
    openMs: 30 * 60_000,
    log: (message, details) => {
      process.stderr.write(`${message} ${JSON.stringify(details ?? {})}\n`);
    },
  });
}

it("empathy evals", async () => {
  const scenarios = await loadScenarios();
  const gemini = geminiOrNull();

  const results: ScenarioResult[] = [];
  for (const scenario of scenarios) {
    if (results.length > 0 && pacing.pauseMs > 0) await pacing.sleep(pacing.pauseMs);
    const options = { provider: gemini ?? dryProvider(scenario), systemPrompt: buildSystemPrompt };
    let result = await runScenario(scenario, options);
    for (const waitMs of pacing.retryWaitsMs) {
      if (!result.error || !RETRYABLE_ERRORS.has(result.error)) break;
      process.stderr.write(`${scenario.id}: ${result.error}, trying again in ${waitMs / 1000}s\n`);
      await pacing.sleep(waitMs);
      result = await runScenario(scenario, options);
    }
    results.push(result);
  }

  process.stdout.write(`\n${formatReport(results, dry ? "dry" : "gemini")}\n`);
  expect(results).toHaveLength(scenarios.length);
});

it("empathy conversation evals", async () => {
  const scripts = await loadConversations();
  const gemini = geminiOrNull();

  const results: ConversationResult[] = [];
  for (const script of scripts) {
    results.push(
      await runConversation(script, {
        provider: gemini ?? dryConversationProvider(script),
        systemPrompt: buildSystemPrompt,
        pacing,
      }),
    );
  }

  process.stdout.write(`\n${formatConversationReport(results, dry ? "dry" : "gemini")}\n`);
  // The verdicts are in the report (a human judges the replies); the run itself only has to finish.
  expect(results).toHaveLength(scripts.length);
});
