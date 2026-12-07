// Prototype and Test stage conversations (docs/must-list-contract.md "Evals"), through the real
// chat turn, the real prompt files and the real server guards.
// `npm run evals:dry`: the scripted replies of each conversation file (no network).
// There is NO real-model mode yet: the Gemini key is a free low-quota one, so the live checks of
// these stages wait for the paid key and are listed in docs/LIVE_CHECKS.md.
// Only picked up by vitest.evals.config.ts, never by `npm test`.
import { expect, it } from "vitest";
import { buildSystemPrompt } from "@/lib/prompt";
import { formatStageReport } from "../phase4/report";
import { dryStageProvider, runStageConversation, type StageResult } from "../phase4/run";
import { EVALS_DIR, loadStageScripts, PROTOTYPE_TEST_STAGES, scriptKey } from "../phase4/scripts";
import { judgeMustStage } from "./checks";

const dry = process.env.EVALS_DRY === "1";

it.runIf(dry)("prototype and test stage conversation evals (dry)", async () => {
  const scripts = await loadStageScripts(EVALS_DIR, PROTOTYPE_TEST_STAGES);
  const results: StageResult[] = [];
  for (const script of scripts) {
    results.push(
      await runStageConversation(script, {
        provider: dryStageProvider(script),
        systemPrompt: buildSystemPrompt,
        judge: judgeMustStage,
      }),
    );
  }
  process.stdout.write(`\n${formatStageReport(results, "dry")}\n`);
  for (const r of results.filter((x) => !x.verdict.pass)) {
    process.stdout.write(`${scriptKey(r.script)} FAILED:\n  ${r.verdict.failures.join("\n  ")}\n`);
  }
  // The scripted replies show the expected behaviour, so every verdict must pass.
  expect(results.filter((r) => !r.verdict.pass).map((r) => scriptKey(r.script))).toEqual([]);
});
