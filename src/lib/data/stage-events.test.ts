// Research events of the stage actions (written in the same transaction as the change).
import { describe, expect, it } from "vitest";
import { createEventRepository } from "./events";
import { createMemoryStore } from "./memory-store";
import { paths } from "./paths";
import { newProjectDoc } from "./projects";
import { runStageAction } from "./stage-actions";

const ref = { projectId: "p1" };
const pending = { to: "define", reason: "grounded persona", suggestedAt: 50 };
const ready = {
  questionsAnsweredInStage: 3,
  messagesInStage: 10,
  artifacts: { persona: { content: "Noa, works nights", updatedAt: 5, version: 1 } },
  evidence: { source: "interviews", recordedAt: 4 },
  pendingTransition: pending,
};

function storeWith(fields: Record<string, unknown>) {
  return createMemoryStore({
    [paths.project(ref)]: {
      ...newProjectDoc({
        teamId: "t1",
        workshopId: "w1",
        memberIds: ["u1", "u2"],
        title: "T",
        now: 1,
      }),
      ...fields,
    },
  });
}

const events = (store: ReturnType<typeof createMemoryStore>) =>
  createEventRepository(store).list(ref);

describe("stage action events", () => {
  it("confirm: one stage_transition initiated by the agent, with the confirming member", async () => {
    const store = storeWith(ready);
    await runStageAction(store, {
      uid: "u2",
      body: { projectId: "p1", action: "confirm" },
      now: 100,
    });
    // A second confirm (another member, same moment) reports the stage and writes nothing.
    await runStageAction(store, {
      uid: "u1",
      body: { projectId: "p1", action: "confirm" },
      now: 101,
    });
    const list = await events(store);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      type: "stage_transition",
      at: 100,
      authorUid: "u2",
      data: { from: "empathy", to: "define", initiatedBy: "agent", messagesInStage: 10 },
    });
  });

  it("back: stage_transition initiated by the student", async () => {
    const store = storeWith({ stage: "define", completedStages: ["empathy"], messagesInStage: 4 });
    const outcome = await runStageAction(store, {
      uid: "u1",
      body: { projectId: "p1", action: "back", to: "empathy" },
      now: 200,
    });
    expect(outcome.result).toEqual({ ok: true, stage: "empathy" });
    expect(await events(store)).toMatchObject([
      {
        type: "stage_transition",
        authorUid: "u1",
        data: { from: "define", to: "empathy", initiatedBy: "student", messagesInStage: 4 },
      },
    ]);
  });

  it("dismiss: transition_declined with the suggested stage; nothing when no suggestion", async () => {
    const store = storeWith(ready);
    await runStageAction(store, {
      uid: "u1",
      body: { projectId: "p1", action: "dismiss" },
      now: 300,
    });
    await runStageAction(store, {
      uid: "u1",
      body: { projectId: "p1", action: "dismiss" },
      now: 301,
    });
    expect(await events(store)).toMatchObject([
      { type: "transition_declined", at: 300, authorUid: "u1", data: { to: "define" } },
    ]);
  });

  it("refused actions (not a member, not allowed) write no event", async () => {
    const store = storeWith({});
    await runStageAction(store, {
      uid: "u9",
      body: { projectId: "p1", action: "dismiss" },
      now: 1,
    });
    await runStageAction(store, {
      uid: "u1",
      body: { projectId: "p1", action: "confirm" },
      now: 1,
    });
    await runStageAction(store, {
      uid: "u1",
      body: { projectId: "p1", action: "back", to: "define" },
      now: 1,
    });
    expect(await events(store)).toEqual([]);
  });
});
