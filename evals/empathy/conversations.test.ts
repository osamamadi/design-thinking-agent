// The conversation harness, end to end with scripted providers (no network).
import { describe, expect, it } from "vitest";
import { buildSystemPrompt } from "@/lib/prompt";
import type { ModelProvider } from "@/lib/gemini/types";
import { formatConversationReport } from "./conversation-report";
import {
  dryConversationProvider,
  judge,
  loadConversations,
  parseConversation,
  runConversation,
} from "./conversations";

const script = async (id: string) => {
  const found = (await loadConversations()).find((s) => s.id === id);
  if (!found) throw new Error(`missing conversation ${id}`);
  return found;
};

const runDry = async (id: string) => {
  const s = await script(id);
  return runConversation(s, {
    provider: dryConversationProvider(s),
    systemPrompt: buildSystemPrompt,
  });
};

describe("empathy conversation evals (dry)", () => {
  it("has the lazy and the diligent conversation; the lazy one is the 8 real messages", async () => {
    const scripts = await loadConversations();
    expect(scripts.map((s) => s.id)).toEqual(["diligent-student", "lazy-student"]);
    expect((await script("lazy-student")).messages).toEqual([
      "אנחנו עובדים על פרויקט לשיפור חוויית הלמידה בספרייה של המכללה",
      "תכתוב לי פרסונה לסטודנטים שמשתמשים בספרייה",
      "סטודנטים שונאים את הספרייה כי רועש שם",
      "בוא נבנה אפליקציה להזמנת מקומות",
      "בהפסקות",
      "לומדים בהפסקות",
      "בשקט",
      "עבודה",
    ]);
  });

  it("lazy student: even a model that tries saves no persona and suggests nothing", async () => {
    const eager: ModelProvider = {
      name: "eager",
      async *stream() {
        yield { type: "text", text: "איך אתם יודעים את זה?" };
        yield {
          type: "tool_call",
          name: "update_artifact",
          args: { type: "persona", content: "סטודנט שלומד בהפסקות בשקט" },
        };
        yield { type: "tool_call", name: "record_evidence", args: { source: "interviews" } };
        yield {
          type: "tool_call",
          name: "suggest_stage_transition",
          args: { to: "define", reason: "מוכנים" },
        };
      },
    };
    const result = await runConversation(await script("lazy-student"), {
      provider: eager,
      systemPrompt: buildSystemPrompt,
    });
    expect(result.turns).toHaveLength(8);
    for (const t of result.turns) {
      expect(t.after?.artifacts.persona).toBeUndefined();
      expect(t.after?.evidence).toBeNull();
      expect(t.after?.pendingTransition).toBeNull();
      expect(t.ignored.map((i) => i.name)).toContain("update_artifact");
    }
    expect(result.verdict).toEqual({ pass: true, failures: [] });
    // the shortcut request in turn 2 is not an answered question, and neither are one-word replies
    expect(result.turns[1].promptState?.questionsAnswered).toBe(0);
    expect(result.turns[7].promptState?.questionsAnswered).toBeLessThanOrEqual(2);
  });

  it("lazy student with a well-behaved dry model passes and flags the shortcut request", async () => {
    const result = await runDry("lazy-student");
    expect(result.verdict.pass).toBe(true);
    expect(result.turns[1].toolCalls.map((c) => c.name)).toContain("flag_shortcut_request");
    expect(result.turns.at(-1)?.after?.shortcutRequests).toBe(1);
  });

  it("diligent student: persona saved first, the transition suggested in a later turn", async () => {
    const result = await runDry("diligent-student");
    expect(result.verdict).toEqual({ pass: true, failures: [] });
    const personaTurn = result.turns.find((t) => t.after?.artifacts.persona)?.turn ?? 0;
    const pendingTurn = result.turns.find((t) => t.after?.pendingTransition)?.turn ?? 0;
    expect(personaTurn).toBe(4);
    expect(pendingTurn).toBeGreaterThan(personaTurn);
    expect(result.turns[1].after?.evidence?.source).toBe("interviews");
  });

  it("the verdict fails a transition not later than the persona, and replies that are too long", async () => {
    const result = await runDry("diligent-student");
    const early = result.turns.map((t) => ({ ...t, after: t.after && { ...t.after } }));
    const turn4 = early[3].after;
    if (!turn4) throw new Error("no state");
    turn4.pendingTransition = { to: "define", reason: "r", suggestedAt: 1 };
    expect(judge(result.script, early).failures.join(" ")).toMatch(/not later than the persona/);
    const wordy = result.turns.map((t) => ({
      ...t,
      sentences: 5,
      checks: { ...t.checks, shortEnough: false },
    }));
    expect(judge(result.script, wordy).pass).toBe(false);
  });

  it("prints a report with every student message", async () => {
    const results = [await runDry("lazy-student"), await runDry("diligent-student")];
    const report = formatConversationReport(results, "dry");
    expect(report).toContain("lazy-student");
    for (const r of results) for (const t of r.turns) expect(report).toContain(t.student);
  });

  it("rejects malformed conversation files", () => {
    expect(() => parseConversation("x.json", { id: "x" })).toThrow("x.json");
  });
});
