import { describe, expect, it } from "vitest";
import type { StageActionBody } from "@/lib/types";
import { toProject } from "./convert";
import { createMemoryStore } from "./memory-store";
import { paths } from "./paths";
import { newProjectDoc } from "./projects";
import { runStageAction } from "./stage-actions";

const ref = { projectId: "p1" };
const persona = { content: "Noa, works nights", updatedAt: 5, version: 1 };

function storeWith(fields: Record<string, unknown>) {
  return createMemoryStore({
    [paths.project(ref)]: {
      ...newProjectDoc({
        teamId: "t1",
        workshopId: "w1",
        memberIds: ["u1", "u2"],
        title: "T",
        now: 10,
      }),
      ...fields,
    },
  });
}

const act = (store: ReturnType<typeof createMemoryStore>, body: StageActionBody, now = 100) =>
  runStageAction(store, { uid: "u1", body, now });
const read = (store: ReturnType<typeof createMemoryStore>) =>
  toProject("p1", store.dump()[paths.project(ref)]);
const ready = {
  questionsAnsweredInStage: 3,
  messagesInStage: 10,
  artifacts: { persona },
  evidence: { source: "interviews", recordedAt: 4 },
  pendingTransition: { to: "define", reason: "grounded persona", suggestedAt: 50 },
};

describe("runStageAction", () => {
  it("confirm moves to the suggested stage once (idempotent)", async () => {
    const store = storeWith(ready);
    const body = { projectId: "p1", action: "confirm" } as const;
    expect((await act(store, body)).result).toEqual({ ok: true, stage: "define" });
    const after = read(store);
    expect(after).toMatchObject({
      stage: "define",
      stageEnteredAt: 100,
      completedStages: ["empathy"],
      questionsAnsweredInStage: 0,
      messagesInStage: 0,
      pendingTransition: null,
      artifacts: { persona },
    });
    expect(after.stageHistory).toEqual([
      {
        from: "empathy",
        to: "define",
        at: 100,
        initiatedBy: "agent",
        briefVersionId: null,
        messagesInStage: 10,
      },
    ]);

    expect((await act(store, body, 200)).result).toEqual({ ok: true, stage: "define" });
    expect(read(store).stageHistory).toHaveLength(1);
    expect(read(store).stage).toBe("define");
  });

  it("confirm without a suggestion is not allowed", async () => {
    const store = storeWith({});
    const outcome = await act(store, { projectId: "p1", action: "confirm" });
    expect(outcome.result).toEqual({ ok: false, code: "not_allowed" });
    expect(read(store).stage).toBe("empathy");
  });

  it("a stale suggestion is refused and cleared", async () => {
    const store = storeWith({ ...ready, artifacts: {} });
    const outcome = await act(store, { projectId: "p1", action: "confirm" });
    expect(outcome.result).toEqual({ ok: false, code: "not_allowed" });
    expect(outcome.detail).toContain("stale");
    expect(read(store)).toMatchObject({ stage: "empathy", pendingTransition: null });
  });

  it("dismiss clears the suggestion and keeps everything else", async () => {
    const store = storeWith(ready);
    const body = { projectId: "p1", action: "dismiss" } as const;
    expect((await act(store, body)).result).toEqual({ ok: true, stage: "empathy" });
    expect(read(store)).toMatchObject({
      stage: "empathy",
      pendingTransition: null,
      questionsAnsweredInStage: 3,
      artifacts: { persona },
    });
    expect((await act(store, body)).result).toEqual({ ok: true, stage: "empathy" });
  });

  it("back goes to an earlier stage, trims completed stages, keeps artifacts", async () => {
    const store = storeWith({
      stage: "ideate-divergent",
      completedStages: ["empathy", "define"],
      messagesInStage: 4,
      questionsAnsweredInStage: 2,
      artifacts: { persona },
    });
    const outcome = await act(store, { projectId: "p1", action: "back", to: "define" });
    expect(outcome.result).toEqual({ ok: true, stage: "define" });
    expect(read(store)).toMatchObject({
      stage: "define",
      completedStages: ["empathy"],
      questionsAnsweredInStage: 0,
      messagesInStage: 0,
      artifacts: { persona },
    });
    expect(read(store).stageHistory.at(-1)).toMatchObject({ initiatedBy: "student", to: "define" });
  });

  it("back to the same or a later stage is not allowed", async () => {
    const store = storeWith({ stage: "define" });
    for (const to of ["define", "prototype"] as const) {
      const outcome = await act(store, { projectId: "p1", action: "back", to });
      expect(outcome.result).toEqual({ ok: false, code: "not_allowed" });
    }
    expect(read(store).stage).toBe("define");
  });

  it("unknown project -> not_found", async () => {
    const outcome = await act(createMemoryStore(), { projectId: "zz", action: "dismiss" });
    expect(outcome.result).toEqual({ ok: false, code: "not_found" });
  });

  it("any member may act; a non-member gets forbidden and nothing changes", async () => {
    const store = storeWith(ready);
    const body = { projectId: "p1", action: "confirm" } as const;
    const outsider = await runStageAction(store, { uid: "intruder", body, now: 100 });
    expect(outsider.result).toEqual({ ok: false, code: "forbidden" });
    expect(read(store).stage).toBe("empathy");
    const member = await runStageAction(store, { uid: "u2", body, now: 100 });
    expect(member.result).toEqual({ ok: true, stage: "define" });
  });
});
