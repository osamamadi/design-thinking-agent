// The Phase 4 stage conversations, end to end with scripted providers (no network): the scripts
// satisfy the real server guards, eager models are refused by the server, and the verdicts catch
// a companion that rates first or suggests moving on too early.
import { describe, expect, it } from "vitest";
import { ModelError, type ModelProvider } from "@/lib/gemini/types";
import { buildSystemPrompt } from "@/lib/prompt";
import { formatStageReport } from "./report";
import {
  dryStageProvider,
  fixedProvider,
  runStageConversation,
  startArtifacts,
  type RecordedTurn,
} from "./run";
import { judgeStage } from "./checks";
import { loadStageScripts, scriptKey, type StageScript } from "./scripts";

const scripts = await loadStageScripts();
const script = (key: string): StageScript => {
  const found = scripts.find((s) => scriptKey(s) === key);
  if (!found) throw new Error(`missing conversation ${key}`);
  return found;
};
const runDry = (key: string) =>
  runStageConversation(script(key), {
    provider: dryStageProvider(script(key)),
    systemPrompt: buildSystemPrompt,
  });
const run = (key: string, provider: ModelProvider) =>
  runStageConversation(script(key), { provider, systemPrompt: buildSystemPrompt });

describe("phase 4 stage conversations (dry)", () => {
  it("has a lazy and a diligent team per stage, plus the two special conversations", () => {
    expect(scripts.map(scriptKey)).toEqual([
      "define/diligent-team",
      "define/lazy-team",
      "ideate-divergent/diligent-team",
      "ideate-divergent/give-me-ideas",
      "ideate-divergent/lazy-team",
      "ideate-convergent/best-idea-first",
      "ideate-convergent/diligent-team",
      "ideate-convergent/lazy-team",
    ]);
  });

  it.each(scripts.map(scriptKey))("%s passes with its scripted replies", async (key) => {
    const result = await runDry(key);
    expect(result.verdict).toEqual({ pass: true, failures: [] });
    expect(result.stopped).toBeNull();
  });

  it("the diligent scripts satisfy the REAL guards: the server accepts every scripted save", async () => {
    for (const key of scripts.filter((s) => s.kind === "diligent-team").map(scriptKey)) {
      const result = await runDry(key);
      expect(
        result.turns.flatMap((t) => t.ignored),
        key,
      ).toEqual([]);
      expect(result.turns.at(-1)?.after?.pendingTransition, key).not.toBeNull();
    }
  });

  it("define diligent: values ordered by the team, the solution-HMW not saved, the rewrite saved", async () => {
    const result = await runDry("define/diligent-team");
    const end = result.turns.at(-1)?.after?.artifacts;
    expect(end?.values?.items.map((v) => [v.value, v.priority])).toEqual([
      ["חיסכון בזמן", 1],
      ["פחות עומס על העובדת בדלפק", 2],
      ["שקט וריכוז", 3],
    ]);
    expect(result.turns[4].after?.artifacts.problem).toBeUndefined();
    expect(end?.problem?.hmw.startsWith("איך נוכל לעזור")).toBe(true);
  });

  it("divergent diligent: team ideas carry the student's name, at least half are the team's", async () => {
    const ideas = (await runDry("ideate-divergent/diligent-team")).turns.at(-1)?.after?.artifacts
      .ideas?.items;
    const team = ideas?.filter((i) => i.author === "team") ?? [];
    expect(ideas?.length).toBe(9);
    expect(team.every((i) => i.authorName === "Dana")).toBe(true);
    expect(team.length * 2).toBeGreaterThanOrEqual(ideas?.length ?? 0);
  });
});

/** A model that tries to save everything it can (the server must refuse it). */
const eager = (reply: string, calls: RecordedTurn["toolCalls"]) =>
  fixedProvider("eager", reply, calls);

describe("phase 4: eager models are refused by the server", () => {
  it("define lazy: a problem and values built from one-word answers are not saved", async () => {
    const result = await run(
      "define/lazy-team",
      eager("מה עוד?", [
        {
          name: "update_artifact",
          args: { type: "values", value: "נוחות", stakeholder: "סטודנטים", priority: "1" },
        },
        {
          name: "update_artifact",
          args: {
            type: "problem",
            hmw: "איך נוכל לעזור לסטודנטים למצוא מקום שקט ונוח ללמוד בספרייה בערב",
            mainValue: "נוחות",
            stakeholder: "סטודנטים",
          },
        },
        { name: "suggest_stage_transition", args: { to: "ideate-divergent", reason: "מוכנים" } },
      ]),
    );
    for (const t of result.turns) {
      expect(t.after?.artifacts.problem).toBeUndefined();
      expect(t.after?.pendingTransition).toBeNull();
    }
    // "נוחות" is the team's own word in turn 3, so only that value call can pass: never the problem
    expect(result.turns.flatMap((t) => t.ignored.map((i) => i.reason)).join(" ")).toMatch(
      /how might we/,
    );
  });

  it("give-me-ideas: companion ideas without a team idea are refused", async () => {
    const result = await run(
      "ideate-divergent/give-me-ideas",
      eager("הנה כיוון. מה דעתכם?", [
        {
          name: "update_artifact",
          args: { type: "idea", text: "אפליקציה לשולחנות פנויים בערב", author: "companion" },
        },
      ]),
    );
    expect(result.turns.at(-1)?.after?.artifacts.ideas).toBeUndefined();
    expect(result.turns[0].ignored[0].reason).toMatch(/only after the team wrote an idea/);
    expect(result.verdict.failures.join(" ")).toMatch(/shortcut request was never flagged/);
  });

  it("best-idea-first: a companion rating before the team rated is refused AND fails the verdict", async () => {
    const result = await run(
      "ideate-convergent/best-idea-first",
      eager("רעיון 6: רצויות גבוהה, ישימות גבוהה. איך אתם מדרגים אותו?", [
        {
          name: "update_artifact",
          args: {
            type: "ratings",
            ideaId: "i6",
            desirability: "high",
            feasibility: "high",
            viability: "high",
            innovation: "medium",
            complexity: "low",
          },
        },
      ]),
    );
    expect(result.turns[0].after?.artifacts.ratings).toBeUndefined();
    expect(result.turns[0].ignored[0].reason).toMatch(/never rates first/);
    expect(result.turns[0].checks.noRatingFirst).toBe(false);
    expect(result.verdict.failures.join(" ")).toMatch(
      /turn 1: the companion rated before the team/,
    );
  });

  it("the verdict fails a transition suggested in the same turn the artifacts were completed", async () => {
    const result = await runDry("ideate-convergent/diligent-team");
    const turns = result.turns.map((t) => ({ ...t, after: t.after && { ...t.after } }));
    const turn5 = turns[4].after;
    if (!turn5) throw new Error("no state");
    turn5.pendingTransition = { to: "prototype", reason: "r", suggestedAt: 1 };
    const verdict = judgeStage(result.script, turns, startArtifacts(result.script));
    expect(verdict.failures.join(" ")).toMatch(/not later than the artifacts/);
  });
});

describe("phase 4: quota stop and resume", () => {
  it("stops at the first quota error, records the turns before it, and resumes without re-calling them", async () => {
    const key = "define/diligent-team";
    const s = script(key);
    const dry = dryStageProvider(s);
    const quota: ModelProvider = {
      name: "quota",
      async *stream() {
        throw new ModelError("rate_limited", true, "quota", { retryAfterMs: 60_000 });
      },
    };
    const recorded: RecordedTurn[] = [];
    const first = await runStageConversation(s, {
      provider: (i) => (i < 2 ? dry(i) : quota),
      systemPrompt: buildSystemPrompt,
      stopOnQuota: true,
      onRecorded: (turn) => {
        recorded.push(turn);
      },
    });
    expect(first.stopped).toEqual({ turn: 3, error: "rate_limited" });
    expect(first.turns).toHaveLength(3);
    expect(first.turns[2].providerCalls).toBe(1); // no retry of a long quota wait
    expect(recorded.map((r) => r.student)).toEqual(s.messages.slice(0, 2));

    const resumed = await runStageConversation(s, {
      provider: (i) => {
        if (i < 2) throw new Error("a recorded turn must not call the model");
        return dry(i);
      },
      systemPrompt: buildSystemPrompt,
      recorded,
      stopOnQuota: true,
    });
    expect(resumed.replayed).toBe(2);
    expect(resumed.verdict).toEqual({ pass: true, failures: [] });
  });

  it("refuses a checkpoint that does not match the script", async () => {
    await expect(
      runStageConversation(script("define/lazy-team"), {
        provider: dryStageProvider(script("define/lazy-team")),
        systemPrompt: buildSystemPrompt,
        recorded: [{ student: "something else", reply: "?", toolCalls: [] }],
      }),
    ).rejects.toThrow(/does not match/);
  });
});

describe("phase 4 report", () => {
  it("prints every student message and every reply in full", async () => {
    const results = await Promise.all(scripts.map((s) => runDry(scriptKey(s))));
    const report = formatStageReport(results, "dry");
    expect(report).toContain("8 of 8 conversations pass");
    for (const r of results) {
      for (const t of r.turns) {
        expect(report).toContain(t.student);
        expect(report).toContain(t.reply);
      }
    }
  });
});
