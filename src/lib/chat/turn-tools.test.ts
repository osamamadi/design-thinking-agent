import { describe, expect, it } from "vitest";
import { companionFallback } from "@/i18n/companion.he";
import { toProject } from "@/lib/data/convert";
import { createMemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { PASTED_MATERIAL_LINE, stateBlock } from "@/lib/prompt/state";
import {
  call,
  collect,
  deltaText,
  projectSeed,
  ref,
  scriptedProvider,
  setup,
  text,
} from "./turn-test-utils";

const PERSONA = "נועה, סטודנטית שעובדת בערב";
const OWN_TEXT =
  "נועה היא סטודנטית שעובדת בערב בחנות ומגיעה לספרייה רק אחרי העבודה, כי בבית אין לה שקט ללמוד. מהראיונות שערכנו שמענו שהיא מתוסכלת מכך שחדרי הלימוד הקבוצתיים נסגרים מוקדם מדי ולכן היא לומדת הרבה בבית קפה";
const conv = (store: ReturnType<typeof createMemoryStore>) =>
  toProject("p1", store.dump()[paths.project(ref)]);

describe("chat turn with tools", () => {
  it("streams text deltas as they arrive and applies tool calls silently", async () => {
    const provider = scriptedProvider([
      text("שמרתי "),
      call("update_artifact", { type: "persona", content: PERSONA }),
      text("את הפרסונה. מה חסר?"),
    ]);
    const { store, run } = setup(provider);
    const events = await collect(await run("m1", OWN_TEXT));
    expect(events.map((e) => e.type)).toEqual(["delta", "delta", "done"]);
    expect(deltaText(events)).toBe("שמרתי את הפרסונה. מה חסר?");
    expect(JSON.stringify(events)).not.toContain("update_artifact");
    expect(conv(store).artifacts.persona).toMatchObject({ content: PERSONA });
    expect(provider.requests).toHaveLength(1);
    expect(provider.requests[0].tools?.map((t) => t.name)).toContain("suggest_stage_transition");
  });

  it("DISABLED follow-up (toolFollowUp: true): ONE follow-up when the model returns only tool calls", async () => {
    const provider = scriptedProvider(
      [call("flag_shortcut_request", { kind: "persona" })],
      [text("מה שמעתם מהמשתמשים?")],
    );
    const { store, run } = setup(provider, { toolFollowUp: true });
    const events = await collect(await run("m1", "תכתוב לי פרסונה"));
    expect(deltaText(events)).toBe("מה שמעתם מהמשתמשים?");
    expect(events.at(-1)?.type).toBe("done");
    expect(provider.requests).toHaveLength(2);
    expect(provider.requests[1].toolCalls).toEqual([
      { type: "tool_call", name: "flag_shortcut_request", args: { kind: "persona" } },
    ]);
    expect(conv(store).shortcutRequests).toBe(1);
  });

  it("one model call: a tools-only reply gets the fixed question matched to what was applied", async () => {
    const provider = scriptedProvider([call("flag_shortcut_request", { kind: "ideas" })]);
    const seen: string[] = [];
    const { store, run } = setup(provider, {
      onModelReply: (reply) => seen.push(...reply.toolCalls.map((c) => c.name)),
    });
    const events = await collect(await run("m1", "תן לי רעיונות"));
    expect(deltaText(events)).toBe(companionFallback.shortcut);
    expect(events.at(-1)?.type).toBe("done");
    expect(provider.requests).toHaveLength(1);
    expect(seen).toEqual(["flag_shortcut_request"]);
    expect(store.dump()[paths.message(ref, "m1_r")]).toMatchObject({
      text: companionFallback.shortcut,
    });
    expect(conv(store).shortcutRequests).toBe(1);
  });

  it("a tools-only reply whose calls the server ignored gets the generic question", async () => {
    const provider = scriptedProvider([
      call("update_artifact", { type: "persona", content: PERSONA }),
    ]);
    const { store, run } = setup(provider);
    const events = await collect(await run("m1", "בהפסקות"));
    expect(deltaText(events)).toBe(companionFallback.generic);
    expect(conv(store).artifacts).toEqual({});
  });

  it("a reply with no text and no tool calls still fails and saves nothing", async () => {
    const provider = scriptedProvider([]);
    const { store, run } = setup(provider);
    const events = await collect(await run("m1", "שלום"));
    expect(events).toEqual([{ type: "error", code: "model_unavailable" }]);
    expect(store.dump()[paths.message(ref, "m1_r")]).toBeUndefined();
  });

  it("sends only the current stage's tools and at most 10 history messages", async () => {
    const seed: Record<string, Record<string, unknown>> = {};
    for (let i = 0; i < 15; i++) {
      seed[paths.message(ref, `old${i}`)] = {
        role: i % 2 ? "companion" : "student",
        text: `הודעה ${i}`,
        createdAt: 10 + i,
        status: "complete",
        ...(i % 2 ? {} : { counted: true }),
      };
    }
    const store = createMemoryStore({ ...projectSeed({ stage: "define" }), ...seed });
    const provider = scriptedProvider([text("מי מקבל את הערך הזה?")]);
    const { run } = setup(provider, { store });
    await collect(await run("m1", "ערך חדש"));
    const request = provider.requests[0];
    expect(request.tools?.map((t) => t.name)).toEqual([
      "update_artifact",
      "suggest_stage_transition",
      "flag_shortcut_request",
    ]);
    const typeEnum = request.tools?.[0].parameters.properties.type.enum;
    expect(typeEnum).toEqual(["problem", "values"]);
    const messages = request.history.flatMap((t) => t.text.split("\n\n"));
    expect(messages).toHaveLength(10);
    expect(messages.at(-1)).toContain("ערך חדש");
  });

  it("logs [usage] counts and saves one model_usage event per call (no text)", async () => {
    const logs: { message: string; details?: Record<string, unknown> }[] = [];
    const usage = { inputTokens: 6000, outputTokens: 80, thoughtsTokens: 120, cachedTokens: 4000 };
    const provider = scriptedProvider([text("מה שמעתם?"), { type: "usage", usage }]);
    const { store, run } = setup(provider, {
      log: (message, details) => logs.push({ message, details }),
    });
    await collect(await run("m1", "שלום"));
    expect(logs.find((l) => l.message === "[usage]")?.details).toEqual({
      stage: "empathy",
      call: 1,
      ...usage,
    });
    expect(store.dump()[paths.event(ref, "model_usage-m1_r-1")]).toMatchObject({
      type: "model_usage",
      authorUid: null,
      data: { stage: "empathy", call: 1, ...usage },
    });
  });

  it("a mostly pasted message adds the pasted-material line; a typed one does not", async () => {
    const provider = scriptedProvider([text("מה למדתם מזה?")], [text("מה למדתם מזה?")]);
    const { run, prompts } = setup(provider);
    const quote = "״אני מגיעה לספרייה רק אחרי העבודה ואין מקום״ אמרה סטודנטית בראיון";
    await collect(await run("m1", quote, undefined, { pasted: true, pastedLength: quote.length }));
    await collect(await run("m2", "אנחנו חושבים שזה קורה בערב"));
    expect(prompts.map((p) => p.pastedMaterial)).toEqual([true, false]);
    expect(stateBlock(prompts[0])).toContain(PASTED_MATERIAL_LINE);
    expect(stateBlock(prompts[1])).not.toContain(PASTED_MATERIAL_LINE);
  });

  it("ignores and logs invalid tool calls; the reply is still saved", async () => {
    const logs: string[] = [];
    const provider = scriptedProvider([
      call("suggest_stage_transition", { to: "define", reason: "ready" }),
      call("hack_the_db", {}),
      text("מי עוד מושפע?"),
    ]);
    const { store, run } = setup(provider, { log: (message) => logs.push(message) });
    const events = await collect(await run("m1", "שלום"));
    expect(events.at(-1)?.type).toBe("done");
    expect(conv(store).pendingTransition).toBeNull();
    expect(logs.filter((l) => l.includes("ignored invalid tool call"))).toHaveLength(2);
  });

  it("counts an answered question and suggests the transition once persona and source are saved", async () => {
    const store = createMemoryStore({
      ...projectSeed({
        questionsAnsweredInStage: 1,
        messagesInStage: 2,
        artifacts: { persona: { content: PERSONA, updatedAt: 3, version: 1 } },
        evidence: { source: "interviews", recordedAt: 4 },
      }),
      [paths.message(ref, "m0")]: { role: "student", text: "hi", createdAt: 5, status: "complete" },
      [paths.message(ref, "m0_r")]: {
        role: "companion",
        text: "מי המשתמשים שלכם?",
        createdAt: 6,
        status: "complete",
      },
    });
    const provider = scriptedProvider([
      call("suggest_stage_transition", { to: "define", reason: "פרסונה מבוססת ראיונות" }),
      text("נשמע מוכנים. רוצים לעבור?"),
    ]);
    const { run, prompts } = setup(provider, { store });
    await collect(await run("m1", "ראיינו שלוש סטודנטיות שעובדות בערב"));
    expect(prompts[0]).toMatchObject({ questionsAnswered: 2, intensity: "MEDIUM" });
    expect(conv(store)).toMatchObject({
      questionsAnsweredInStage: 2,
      messagesInStage: 4,
      pendingTransition: { to: "define", reason: "פרסונה מבוססת ראיונות" },
    });
  });

  it("ignores a persona the students never wrote and a suggestion without a source", async () => {
    const provider = scriptedProvider([
      call("record_evidence", { source: "interviews" }),
      call("update_artifact", { type: "persona", content: PERSONA }),
      call("suggest_stage_transition", { to: "define", reason: "מוכנים" }),
      text("מה עוד אתם יודעים עליהם?"),
    ]);
    const { store, run } = setup(provider);
    await collect(await run("m1", "בהפסקות"));
    expect(conv(store)).toMatchObject({ artifacts: {}, evidence: null, pendingTransition: null });
  });

  it("does not count a short reply or a reply to a statement", async () => {
    const provider = scriptedProvider([text("אוקיי. ספרו לי עוד.")]);
    const { store, run, prompts } = setup(provider);
    await collect(await run("m1", "אנחנו בונים משהו לסטודנטים"));
    await collect(await run("m2", "יש לנו הרבה רעיונות טובים"));
    expect(prompts.map((p) => p.questionsAnswered)).toEqual([0, 0]);
    expect(conv(store).questionsAnsweredInStage).toBe(0);
  });

  it("a resend of an answered message applies nothing twice", async () => {
    const provider = scriptedProvider([
      call("flag_shortcut_request", { kind: "report" }),
      text("מה כבר כתבתם?"),
    ]);
    const { store, run } = setup(provider);
    await collect(await run("m1", "תכתוב את הדוח"));
    await collect(await run("m1", "תכתוב את הדוח"));
    expect(provider.requests).toHaveLength(1);
    expect(conv(store).shortcutRequests).toBe(1);
  });
});
