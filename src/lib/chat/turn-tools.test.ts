import { describe, expect, it } from "vitest";
import { newConversationDoc } from "@/lib/data/conversations";
import { toConversation } from "@/lib/data/convert";
import { createMemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { call, collect, deltaText, ref, scriptedProvider, setup, text } from "./turn-test-utils";

const PERSONA = "נועה, סטודנטית שעובדת בערב";
const OWN_TEXT =
  "נועה היא סטודנטית שעובדת בערב בחנות ומגיעה לספרייה רק אחרי העבודה, כי בבית אין לה שקט ללמוד. מהראיונות שערכנו שמענו שהיא מתוסכלת מכך שחדרי הלימוד הקבוצתיים נסגרים מוקדם מדי ולכן היא לומדת הרבה בבית קפה";
const conv = (store: ReturnType<typeof createMemoryStore>) =>
  toConversation("c1", store.dump()[paths.conversation(ref)]);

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

  it("runs ONE follow-up when the model returns only tool calls", async () => {
    const provider = scriptedProvider(
      [call("flag_shortcut_request", { kind: "persona" })],
      [text("מה שמעתם מהמשתמשים?")],
    );
    const { store, run } = setup(provider);
    const events = await collect(await run("m1", "תכתוב לי פרסונה"));
    expect(deltaText(events)).toBe("מה שמעתם מהמשתמשים?");
    expect(events.at(-1)?.type).toBe("done");
    expect(provider.requests).toHaveLength(2);
    expect(provider.requests[1].toolCalls).toEqual([
      { type: "tool_call", name: "flag_shortcut_request", args: { kind: "persona" } },
    ]);
    expect(conv(store).shortcutRequests).toBe(1);
  });

  it("with the follow-up off, a tools-only reply fails and saves nothing", async () => {
    const provider = scriptedProvider([call("flag_shortcut_request", { kind: "ideas" })]);
    const seen: string[] = [];
    const { store, run } = setup(provider, {
      toolFollowUp: false,
      onModelReply: (reply) => seen.push(...reply.toolCalls.map((c) => c.name)),
    });
    const events = await collect(await run("m1", "תן לי רעיונות"));
    expect(events).toEqual([{ type: "error", code: "model_unavailable" }]);
    expect(provider.requests).toHaveLength(1);
    expect(seen).toEqual(["flag_shortcut_request"]);
    expect(store.dump()[paths.message(ref, "m1_r")]).toBeUndefined();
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
      [paths.conversation(ref)]: {
        ...newConversationDoc("hi", 1),
        questionsAnsweredInStage: 1,
        messagesInStage: 2,
        artifacts: { persona: { content: PERSONA, updatedAt: 3 } },
        evidence: { source: "interviews", recordedAt: 4 },
      },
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
