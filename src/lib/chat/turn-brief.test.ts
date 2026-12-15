// Phase 5 mock-LLM turns (scripted provider, tests only): the brief in the prompt, version ids on
// messages and transitions, brief text never saved as team work, the origin question once, and
// older documents that know nothing about briefs.
import { describe, expect, it } from "vitest";
import { QUALIFYING, saveInput } from "@/lib/brief/test-fixtures";
import { saveBrief } from "@/lib/data/briefs";
import { toProject } from "@/lib/data/convert";
import { createMemoryStore, type MemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { runStageAction } from "@/lib/data/stage-actions";
import { buildSystemPrompt, type PromptFileReader } from "@/lib/prompt/build";
import type { DocData } from "@/lib/data/store";
import type { ModelProvider } from "@/lib/gemini/types";
import type { PromptState } from "@/lib/prompt/state";
import { BRIEF_IN_PROMPT } from "@/lib/prompt/state";
import { call, collect, projectSeed, ref, scriptedProvider, setup, text } from "./turn-test-utils";

const PERSONA = "נועה, סטודנטית שעובדת בערב";
const files: Record<string, string> = {
  "base.md": "BASE",
  "guardrails.md": "GUARD",
  "stages/empathy.md": "EMPATHY",
  "stages/define.md": "DEFINE",
};
const reader: PromptFileReader = async (p) => files[p] ?? "";

/** A team that answered one question, saved a persona, and was just asked another question. */
function readyStore(fields: DocData = {}, extra: Record<string, DocData> = {}): MemoryStore {
  return createMemoryStore({
    ...projectSeed({
      questionsAnsweredInStage: 1,
      messagesInStage: 2,
      artifacts: { persona: { content: PERSONA, updatedAt: 3, version: 1 } },
      ...fields,
    }),
    [paths.message(ref, "m0")]: { role: "student", text: "hi", createdAt: 5, status: "complete" },
    [paths.message(ref, "m0_r")]: {
      role: "companion",
      text: "מי המשתמשים שלכם?",
      createdAt: 6,
      status: "complete",
    },
    ...extra,
  });
}

async function withBrief(store: MemoryStore, content = QUALIFYING) {
  const saved = await saveBrief(store, {
    ref,
    uid: "u1",
    name: "Dana",
    input: saveInput(content),
    now: 7,
  });
  if (!saved.ok) throw new Error(saved.code);
  return saved.brief;
}

function promptCapture(store: MemoryStore, provider: ModelProvider) {
  const texts: string[] = [];
  const prompts: PromptState[] = [];
  const t = setup(provider, {
    store,
    systemPrompt: async (state) => {
      const prompt = await buildSystemPrompt(state, reader);
      prompts.push(state);
      texts.push(prompt);
      return prompt;
    },
  });
  return { run: t.run, texts, prompts };
}

const project = (store: MemoryStore) => toProject("p1", store.dump()[paths.project(ref)]);
const doc = (store: MemoryStore, path: string) => store.dump()[path];
const ANSWER = "ראיינו שלוש סטודנטיות שעובדות בערב";

describe("chat turn with a project brief (mock LLM)", () => {
  // DISABLED while the brief is hidden (BRIEF_IN_PROMPT, docs/DISABLED-FEATURES-token-work.md).
  it.skipIf(!BRIEF_IN_PROMPT)(
    "puts the brief in the prompt and records its version on both messages and the event",
    async () => {
      const store = readyStore();
      const brief = await withBrief(store);
      const provider = scriptedProvider([text("כתבתם על ספריית הקמפוס; מה עוד?")]);
      const { run, texts, prompts } = promptCapture(store, provider);
      await collect(await run("m1", "שלום"));

      expect(texts[0]).toContain("# Project brief");
      expect(texts[0]).toContain(`Quotes and findings: ${QUALIFYING.findings}`);
      expect(texts[0]).toContain("Project brief: saved.");
      expect(prompts[0].brief?.versionId).toBe(brief.versionId);
      expect(doc(store, paths.message(ref, "m1")).briefVersionId).toBe(brief.versionId);
      expect(doc(store, paths.message(ref, "m1_r")).briefVersionId).toBe(brief.versionId);
      expect(doc(store, paths.event(ref, "message_sent-m1")).data).toMatchObject({
        briefVersionId: brief.versionId,
      });
    },
  );

  it.skipIf(!BRIEF_IN_PROMPT)(
    "the reply records the version its prompt used, even if a teammate saves meanwhile",
    async () => {
      const store = readyStore();
      const v1 = await withBrief(store);
      let resume = () => {};
      const gate = new Promise<void>((resolve) => (resume = resolve));
      const gated: ModelProvider = {
        name: "test",
        async *stream() {
          await gate;
          yield text("ומה עוד?");
        },
      };
      const { run, texts } = promptCapture(store, gated);
      const stream = await run("m1", "שלום");
      const v2 = await saveBrief(store, {
        ref,
        uid: "u1",
        name: "Dana",
        input: saveInput({ ...QUALIFYING, notes: "עוד" }, v1.versionId),
        now: 50,
      });
      resume();
      await collect(stream);
      expect(v2.ok && v2.brief.versionId).not.toBe(v1.versionId);
      expect(doc(store, paths.message(ref, "m1_r")).briefVersionId).toBe(v1.versionId);
      expect(texts[0]).not.toContain("Notes: עוד");
    },
  );

  it("brief text is never saved as the team's persona", async () => {
    const longPersona =
      "נועה היא סטודנטית שנה שנייה שעובדת בערבים בחנות ומגיעה לספרייה רק אחרי העבודה כדי ללמוד בשקט, כי בבית יש רעש והיא מתוסכלת מכך שחדרי הלימוד נסגרים מוקדם מדי בכל ערב";
    const store = readyStore({ artifacts: {} });
    await withBrief(store, { ...QUALIFYING, customer: longPersona });
    const provider = scriptedProvider([
      call("update_artifact", { type: "persona", content: longPersona }),
      text("מה שמעתם ממנה?"),
    ]);
    const { run } = promptCapture(store, provider);
    await collect(await run("m1", "כן"));
    expect(project(store).artifacts.persona).toBeUndefined();
  });

  it.skipIf(!BRIEF_IN_PROMPT)(
    "asks the origin question once, does not block the transition, and records versions on the move",
    async () => {
      const store = readyStore();
      const brief = await withBrief(store);
      expect(project(store).evidence).toMatchObject({ origin: "brief" });
      const provider = scriptedProvider([
        call("suggest_stage_transition", { to: "define", reason: "מוכנים" }),
        text("כתבתם ש״הכול סגור״; איך הגעתם לזה?"),
      ]);
      const { run, prompts, texts } = promptCapture(store, provider);
      await collect(await run("m1", ANSWER));

      expect(prompts[0].originQuestionDue).toBe(true);
      expect(texts[0]).toContain("Brief origin question: due.");
      expect(project(store).briefOriginAskedAt).not.toBeNull();
      expect(project(store).pendingTransition).toMatchObject({ to: "define" });
      expect(doc(store, paths.event(ref, "brief_origin_asked-m1_r"))).toMatchObject({
        type: "brief_origin_asked",
        authorUid: null,
        data: { briefVersionId: brief.versionId, stage: "empathy" },
      });

      await collect(await run("m2", "עדיין חושבים על זה, אבל נראה לנו שכן"));
      expect(prompts[1].originQuestionDue).toBe(false);
      expect(
        Object.keys(store.dump()).filter((p) => p.includes("brief_origin_asked")),
      ).toHaveLength(1);

      // The team confirms without answering: the move records the brief version.
      const moved = await runStageAction(store, {
        uid: "u1",
        body: { projectId: "p1", action: "confirm" },
        now: 9_000,
      });
      expect(moved.result).toEqual({ ok: true, stage: "define" });
      expect(project(store).stageHistory.at(-1)?.briefVersionId).toBe(brief.versionId);
      const transition = Object.values(store.dump()).find((d) => d.type === "stage_transition");
      expect(transition?.data).toMatchObject({ briefVersionId: brief.versionId });
    },
  );

  it("a stopped reply does not use up the origin question", async () => {
    const store = readyStore();
    await withBrief(store);
    const abort = new AbortController();
    const provider: ModelProvider = {
      name: "test",
      async *stream({ signal }) {
        yield text("כתבתם ש");
        abort.abort();
        if (signal.aborted) return;
        yield text("never");
      },
    };
    const { run } = setup(provider, { store });
    await collect(await run("m1", ANSWER, abort.signal));
    expect(doc(store, paths.message(ref, "m1_r"))).toMatchObject({ status: "stopped" });
    expect(project(store).briefOriginAskedAt).toBeNull();
  });

  it("the students' own source in the chat replaces evidence from the brief", async () => {
    const store = readyStore();
    await withBrief(store);
    const provider = scriptedProvider([
      call("record_evidence", { source: "observations" }),
      text("ומה ראיתם?"),
    ]);
    const { run } = setup(provider, { store });
    await collect(await run("m1", "עשינו תצפית בספרייה בערב"));
    expect(project(store).evidence).toMatchObject({ source: "observations", origin: "chat" });
  });
});

describe("older documents without any brief fields", () => {
  it("a full mock turn and a stage move work as before, with no brief recorded", async () => {
    const seeded = projectSeed({
      questionsAnsweredInStage: 1,
      messagesInStage: 2,
      artifacts: { persona: { content: PERSONA, updatedAt: 3, version: 1 } },
      evidence: { source: "interviews", recordedAt: 4 }, // no origin
      stageHistory: [
        { from: "define", to: "empathy", at: 2, initiatedBy: "student", messagesInStage: 0 },
      ],
    });
    const old = { ...seeded[paths.project(ref)] } as DocData;
    delete old.brief;
    delete old.briefOriginAskedAt;
    const store = readyStore({}, { [paths.project(ref)]: old });
    expect(doc(store, paths.project(ref))).not.toHaveProperty("brief");

    const provider = scriptedProvider([
      call("suggest_stage_transition", { to: "define", reason: "מוכנים" }),
      text("נשמע מוכנים. רוצים לעבור?"),
    ]);
    const { run, texts, prompts } = promptCapture(store, provider);
    const events = await collect(await run("m1", ANSWER));
    expect(events.at(-1)?.type).toBe("done");
    expect(prompts[0]).toMatchObject({
      brief: null,
      originQuestionDue: false,
      transitionReady: true,
    });
    expect(texts[0].includes("Project brief: none. The work is not based on real data.")).toBe(
      BRIEF_IN_PROMPT,
    );
    expect(texts[0]).toContain("recorded: yes\n");
    expect(doc(store, paths.message(ref, "m1")).briefVersionId).toBeNull();
    expect(doc(store, paths.message(ref, "m1_r")).briefVersionId).toBeNull();

    const moved = await runStageAction(store, {
      uid: "u1",
      body: { projectId: "p1", action: "confirm" },
      now: 9_000,
    });
    expect(moved.result).toEqual({ ok: true, stage: "define" });
    const after = project(store);
    expect(after.brief).toBeNull();
    expect(after.stageHistory.map((h) => h.briefVersionId)).toEqual([null, null]);
    const transition = Object.values(store.dump()).find((d) => d.type === "stage_transition");
    expect(transition?.data).toMatchObject({ briefVersionId: "" });
  });
});
