// `npm run evals`: runs the 8 Empathy scenarios through the real chat turn, the real prompt files
// and the real Gemini provider, ONE model call per scenario, sequentially, then prints the report.
// `npm run evals:dry` uses a scripted provider instead (no network, no key needed).
// Only picked up by vitest.evals.config.ts, never by `npm test`.
import { expect, it } from "vitest";
import { createGeminiProvider } from "@/lib/gemini/gemini";
import type { ModelProvider } from "@/lib/gemini/types";
import { buildSystemPrompt } from "@/lib/prompt";
import { dryProvider, loadScenarios, runScenario, type ScenarioResult } from "./harness";
import { formatReport } from "./report";

const dry = process.env.EVALS_DRY === "1";

it("empathy evals", async () => {
  const scenarios = await loadScenarios();
  let gemini: ModelProvider | null = null;
  if (!dry) {
    if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL) {
      throw new Error("GEMINI_API_KEY and GEMINI_MODEL must be set (in .env.local) to run evals.");
    }
    gemini = createGeminiProvider();
  }

  const results: ScenarioResult[] = [];
  for (const scenario of scenarios) {
    results.push(
      await runScenario(scenario, {
        provider: gemini ?? dryProvider(scenario),
        systemPrompt: buildSystemPrompt,
      }),
    );
  }

  process.stdout.write(`\n${formatReport(results, dry ? "dry" : "gemini")}\n`);
  expect(results).toHaveLength(scenarios.length);
});
