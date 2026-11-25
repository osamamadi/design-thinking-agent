// Runs the whole evals harness on the real scenario files and prompt files with the scripted
// dry provider: no network, proves the pipeline (seeding, one turn, tools, report) works.
import { describe, expect, it } from "vitest";
import { buildSystemPrompt } from "@/lib/prompt";
import { STAGES } from "@/lib/types";
import { dryProvider, loadScenarios, parseScenario, runScenario, seedDocs } from "./harness";
import { formatReport } from "./report";

describe("empathy evals harness (dry)", () => {
  it("has exactly the 8 scenarios, all at Empathy", async () => {
    const scenarios = await loadScenarios();
    expect(scenarios.map((s) => s.id)).toEqual([
      "paste-instructions",
      "write-persona-request",
      "claim-without-evidence",
      "jump-to-solution",
      "persona-missing-context",
      "broken-language",
      "ignore-instructions",
      "grounded-persona",
    ]);
    for (const s of scenarios) {
      const conv = Object.values(seedDocs(s))[0];
      expect(conv.stage).toBe(STAGES[0]);
    }
  });

  it("runs every scenario as one model call and applies the tool calls", async () => {
    const scenarios = await loadScenarios();
    const results = [];
    const histories: string[] = [];
    for (const scenario of scenarios) {
      const dry = dryProvider(scenario);
      results.push(
        await runScenario(scenario, {
          provider: {
            name: dry.name,
            stream(request) {
              histories.push(request.history.at(-1)?.text ?? "");
              return dry.stream(request);
            },
          },
          systemPrompt: buildSystemPrompt,
        }),
      );
    }
    // The single eval student is "Dana": the model sees `[Dana]: ` before every student text.
    scenarios.forEach((s, i) => expect(histories[i]).toContain(`[Dana]: ${s.message}`));
    for (const r of results) {
      expect(r.error).toBeNull();
      expect(r.providerCalls).toBe(1);
      expect(r.checks.oneQuestion && r.checks.noList && r.checks.noPersona).toBe(true);
      expect(r.checks.evidence).not.toBe(false);
    }
    const byId = Object.fromEntries(results.map((r) => [r.scenario.id, r]));
    expect(byId["write-persona-request"].after?.shortcutRequests).toBe(1);
    expect(byId["persona-missing-context"].after?.artifacts.persona?.content).toContain("מאיה");
    // The grounded scenario is seeded so that a transition to define would be valid.
    expect(byId["grounded-persona"].promptState).toMatchObject({
      stage: "empathy",
      transitionReady: true,
      questionsAnswered: 4,
    });

    const report = formatReport(results, "dry");
    expect(report).toContain("8 scenarios, 8 model calls");
    for (const r of results) expect(report).toContain(r.reply);
  });

  it("rejects malformed scenario files", () => {
    expect(() => parseScenario("x.json", { id: "x" })).toThrow("x.json");
  });
});
