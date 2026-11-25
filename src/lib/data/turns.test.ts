import { describe, expect, it } from "vitest";
import { toProject } from "./convert";
import { createMemoryStore, type MemoryStore } from "./memory-store";
import { paths } from "./paths";
import { newProjectDoc } from "./projects";
import { completeTurn, type CompleteTurnInput } from "./turns";

const ref = { projectId: "p1" };
const seed = { displayName: "Dana", email: null, photoURL: null };
const persona = { content: "Noa, from interviews", updatedAt: 5, version: 1 };
const project = (now: number) =>
  newProjectDoc({ teamId: "t1", workshopId: "w1", memberIds: ["u1"], title: "T", now });

function storeWith(fields: Record<string, unknown> = {}) {
  return createMemoryStore({
    [paths.project(ref)]: { ...project(1), ...fields },
  });
}

const turn = (store: MemoryStore, id: string, over: Partial<CompleteTurnInput> = {}) =>
  completeTurn(store, {
    ref,
    uid: "u1",
    studentMessageId: id,
    studentText: "the users are night students",
    companionText: "Where did you hear that?",
    status: "complete",
    userSeed: seed,
    now: 100,
    ...over,
  });
const read = (store: MemoryStore) => toProject("p1", store.dump()[paths.project(ref)]);

describe("completeTurn stage state", () => {
  it("counts answered questions and messages in the stage, once per student message", async () => {
    const store = storeWith();
    await turn(store, "m1", { questionAnswered: true });
    await turn(store, "m1", { questionAnswered: true });
    await turn(store, "m2", { questionAnswered: false, status: "stopped" });
    expect(read(store)).toMatchObject({ questionsAnsweredInStage: 1, messagesInStage: 4 });
  });

  it("applies valid tool calls on a complete turn in the same write", async () => {
    const store = storeWith({ questionsAnsweredInStage: 1, artifacts: { persona } });
    const own =
      "נועה היא סטודנטית שעובדת בערב בחנות ומגיעה לספרייה רק אחרי העבודה, כי בבית אין לה שקט ללמוד. מהראיונות שערכנו שמענו שהיא מתוסכלת מכך שחדרי הלימוד הקבוצתיים נסגרים מוקדם מדי ולכן היא לומדת הרבה בבית קפה";
    const result = await turn(store, "m1", {
      questionAnswered: true,
      studentText: own,
      recentStudentTexts: [own],
      toolCalls: [
        { name: "record_evidence", args: { source: "interviews" } },
        { name: "update_artifact", args: { type: "persona", content: "Noa, works nights" } },
        { name: "suggest_stage_transition", args: { to: "define", reason: "grounded" } },
      ],
    });
    expect(result.tools?.ignored).toEqual([]);
    expect(read(store)).toMatchObject({
      questionsAnsweredInStage: 2,
      // A new save of an existing persona bumps its version (research event artifact_saved).
      artifacts: { persona: { content: "Noa, works nights", updatedAt: 100, version: 2 } },
      evidence: { source: "interviews", recordedAt: 100 },
      pendingTransition: { to: "define", reason: "grounded", suggestedAt: 100 },
    });
  });

  it("a turn flagged as a shortcut request counts no answered question", async () => {
    const store = storeWith({ questionsAnsweredInStage: 1 });
    await turn(store, "m1", {
      questionAnswered: true,
      toolCalls: [{ name: "flag_shortcut_request", args: { kind: "persona" } }],
    });
    expect(read(store)).toMatchObject({ questionsAnsweredInStage: 1, shortcutRequests: 1 });
  });

  it("ignores a persona and a source the students never wrote", async () => {
    const store = storeWith({ questionsAnsweredInStage: 1 });
    const result = await turn(store, "m1", {
      recentStudentTexts: ["בהפסקות", "בשקט"],
      toolCalls: [
        { name: "record_evidence", args: { source: "interviews" } },
        { name: "update_artifact", args: { type: "persona", content: "Noa" } },
      ],
    });
    expect(result.tools?.ignored.map((i) => i.name)).toEqual([
      "record_evidence",
      "update_artifact",
    ]);
    expect(read(store)).toMatchObject({ artifacts: {}, evidence: null });
  });

  it("ignores tool calls on a stopped turn", async () => {
    const store = storeWith();
    await turn(store, "m1", {
      status: "stopped",
      toolCalls: [{ name: "flag_shortcut_request", args: { kind: "ideas" } }],
    });
    expect(read(store).shortcutRequests).toBe(0);
  });

  it("does not wipe the saved persona or pending suggestion when a turn changes neither", async () => {
    const pending = { to: "define", reason: "r", suggestedAt: 50 };
    const store = storeWith({
      artifacts: { persona },
      pendingTransition: pending,
      questionsAnsweredInStage: 3,
    });
    await turn(store, "m1", {
      toolCalls: [{ name: "suggest_stage_transition", args: { to: "test", reason: "skip" } }],
    });
    await turn(store, "m2");
    const doc = store.dump()[paths.project(ref)];
    expect(doc.artifacts).toEqual({ persona });
    expect(doc.pendingTransition).toEqual(pending);
  });

  it("an invalid suggestion (too few answers) is ignored and reported", async () => {
    const store = storeWith({ artifacts: { persona } });
    const result = await turn(store, "m1", {
      toolCalls: [{ name: "suggest_stage_transition", args: { to: "define", reason: "r" } }],
    });
    expect(result.tools?.ignored).toHaveLength(1);
    expect(read(store).pendingTransition).toBeNull();
  });
});
