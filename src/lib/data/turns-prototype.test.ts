// Full scripted chat turns (startChatTurn -> completeTurn) in Prototype and Test: what is saved,
// the research events, the brief as a source of stakeholders, and old project documents.
import { describe, expect, it } from "vitest";
import {
  FEEDBACK,
  FEEDBACK_MSG,
  PLAN_ARGS,
  PLAN_MSG,
  RENDER_ARGS,
  SAVED_PLAN,
  savedWireframes,
  SIMULATION_ARGS,
  VAGUE_MSG,
} from "@/lib/agent/prototype-fixtures";
import {
  call,
  collect,
  projectSeed,
  ref,
  scriptedProvider,
  setup,
  text,
} from "@/lib/chat/turn-test-utils";
import { toProject } from "./convert";
import { createMemoryStore } from "./memory-store";
import { paths } from "./paths";
import { BRIEF_IN_PROMPT } from "@/lib/prompt/state";
import type { DocData } from "./store";

const project = (store: ReturnType<typeof createMemoryStore>) =>
  toProject("p1", store.dump()[paths.project(ref)]);
const events = (store: ReturnType<typeof createMemoryStore>) =>
  Object.entries(store.dump())
    .filter(([path]) => path.startsWith(`${paths.events(ref)}/`))
    .map(
      ([path, doc]) =>
        ({ id: path.split("/").at(-1), ...doc }) as { id?: string; type?: unknown } & DocData,
    );

describe("Prototype turns", () => {
  it("plan in turn 1, wireframe in turn 2 (refused in turn 1), simulation in turn 3, with events", async () => {
    const store = createMemoryStore(projectSeed({ stage: "prototype" }));
    const provider = scriptedProvider(
      [
        text("מה תבדקו?"),
        call("update_artifact", PLAN_ARGS),
        call("render_wireframe", RENDER_ARGS),
      ],
      [text("איך זה נראה לכם?"), call("render_wireframe", RENDER_ARGS)],
      [
        text("דמיינו סטודנט עייף. איך תבדקו את זה עם אחד אמיתי?"),
        call("simulate_stakeholder", SIMULATION_ARGS),
      ],
    );
    const { run } = setup(provider, { store });
    await collect(await run("m1", PLAN_MSG));
    expect(project(store).artifacts.prototypePlan).toMatchObject({ users: PLAN_ARGS.users });
    expect(project(store).artifacts.wireframes).toBeUndefined();

    await collect(await run("m2", "נשמח לראות איך זה ייראה, הסטודנטים שעובדים בערב צריכים את זה"));
    const after2 = project(store).artifacts;
    expect(after2.wireframes?.items.map((w) => [w.id, w.author])).toEqual([["w1", "companion"]]);

    await collect(await run("m3", "בסדר, נמשיך לבדוק את המסך"));
    expect(project(store).artifacts.simulations?.items[0]).toMatchObject({
      id: "s1",
      wireframeId: "w1",
    });

    const byId = Object.fromEntries(events(store).map((e) => [e.id, e]));
    expect(byId["artifact_saved-prototypePlan-m1_r"]).toMatchObject({
      type: "artifact_saved",
      authorUid: "u1",
      data: { type: "prototypePlan", version: 1 },
    });
    expect(byId["wireframe_version-w1"]).toMatchObject({
      type: "wireframe_version",
      authorUid: null,
      data: { author: "companion", number: 1, components: 3, stage: "prototype" },
    });
    expect(byId["artifact_saved-wireframes-m2_r"]).toBeDefined();
    expect(byId["artifact_saved-simulations-m3_r"]).toMatchObject({
      data: { type: "simulations", version: 1 },
    });
  });

  it("an invalid wireframe spec is never saved", async () => {
    const store = createMemoryStore(
      projectSeed({ stage: "prototype", artifacts: { prototypePlan: SAVED_PLAN } }),
    );
    const bad = {
      ...RENDER_ARGS,
      spec: JSON.stringify({ components: [{ type: "iframe", src: "x" }] }),
    };
    const { run } = setup(scriptedProvider([text("?"), call("render_wireframe", bad)]), { store });
    await collect(await run("m1", "נראה לנו טוב"));
    expect(project(store).artifacts.wireframes).toBeUndefined();
    expect(events(store).some((e) => e.type === "wireframe_version")).toBe(false);
  });
});

describe("Test turns", () => {
  const testSeed = (artifacts = {}) =>
    projectSeed({
      stage: "test",
      artifacts: { prototypePlan: SAVED_PLAN, wireframes: savedWireframes(1), ...artifacts },
    });

  it("vague feedback: saved with the warning, a text_warning event and the state line", async () => {
    const store = createMemoryStore(testSeed());
    const feedback = {
      type: "test_feedback",
      stakeholder: "רכזת המלגות",
      feedback: "היה בסדר",
      kind: "quote",
    };
    const { run, prompts } = setup(
      scriptedProvider([text("מה היא עשתה?"), call("update_artifact", feedback)]),
      { store },
    );
    await collect(await run("m1", VAGUE_MSG));
    expect(project(store).artifacts.testFeedback?.items[0]).toMatchObject({
      id: "f1",
      warning: "vague",
    });
    expect(events(store).find((e) => e.id === "text_warning-f1")).toMatchObject({
      type: "text_warning",
      authorUid: "u1",
      data: { kind: "vague_feedback", stage: "test" },
    });
    await collect(await run("m2", "היא אמרה שזה מובן"));
    const { stateBlock } = await import("@/lib/prompt/state");
    expect(stateBlock(prompts[1])).toContain("The last feedback (f1) was flagged as vague");
  });

  // DISABLED while the brief is hidden (BRIEF_IN_PROMPT, docs/DISABLED-FEATURES-token-work.md).
  it.skipIf(!BRIEF_IN_PROMPT)(
    "a stakeholder from the brief counts (the brief version is read in the turn)",
    async () => {
      const store = createMemoryStore({
        ...testSeed(),
        [paths.project(ref)]: {
          ...testSeed()[paths.project(ref)],
          brief: { versionId: "b1", versionNumber: 1, savedAt: 1, qualifies: true },
        },
        [paths.briefVersion(ref, "b1")]: {
          versionId: "b1",
          versionNumber: 1,
          source: "interviews",
          customer: "דיקנט הסטודנטים",
          stakeholders: "מנהלת הספרייה, רכזי המלגות",
          problems: "",
          findings: "x",
          unknowns: "",
          notes: "",
        },
      });
      const feedback = {
        type: "test_feedback",
        stakeholder: "מנהלת הספרייה",
        feedback: FEEDBACK,
        kind: "quote",
      };
      const msg = FEEDBACK_MSG.replace("פגשנו את רכזת המלגות.", "פגשנו אותה אתמול.");
      const { run } = setup(
        scriptedProvider([text("מה עשתה אחר כך?"), call("update_artifact", feedback)]),
        {
          store,
        },
      );
      await collect(await run("m1", msg));
      expect(project(store).artifacts.testFeedback?.items[0]).toMatchObject({
        stakeholder: "מנהלת הספרייה",
      });
    },
  );

  it("never simulates the customer in Test and never suggests a next stage", async () => {
    const store = createMemoryStore(testSeed());
    const { run } = setup(
      scriptedProvider([
        text("?"),
        call("simulate_stakeholder", SIMULATION_ARGS),
        call("suggest_stage_transition", { to: "test", reason: "x" }),
      ]),
      { store },
    );
    await collect(await run("m1", "תגידו לנו מה הלקוח היה אומר"));
    const after = project(store);
    expect(after.artifacts.simulations).toBeUndefined();
    expect(after.pendingTransition).toBeNull();
  });
});

describe("old project documents", () => {
  it("a Phase 4 project (no new fields) loads and chats exactly as before", async () => {
    const store = createMemoryStore(
      projectSeed({
        stage: "define",
        artifacts: { persona: { content: "נועה", updatedAt: 1, version: 1 } },
      }),
    );
    const { run } = setup(scriptedProvider([text("מה הערך?")]), { store });
    const out = await collect(await run("m1", "שלום"));
    expect(out.at(-1)).toMatchObject({ type: "done" });
    const after = project(store);
    expect(after.artifacts).toEqual({ persona: { content: "נועה", updatedAt: 1, version: 1 } });
    const types = events(store).map((e) => e.type);
    for (const t of ["artifact_saved", "wireframe_version", "text_warning"]) {
      expect(types).not.toContain(t);
    }
  });
});
