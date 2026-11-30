import { describe, expect, it } from "vitest";
import { createWorkshopRepository } from "@/lib/data/workshops";
import { createWorld, projectPath } from "./test-world";
import { buildTeamDetail, buildWorkshopDetail, listWorkshopSummaries } from "./views";

describe("admin workshop list", () => {
  it("lists every workshop newest first with its team count", async () => {
    const w = await createWorld("First");
    await w.addStudent("u1", "Dana", 1);
    await w.addStudent("u2", "Omer", 2);
    await w.team("Lions", "u1", 100);
    await w.team("Tigers", "u2", 110);
    const second = await createWorkshopRepository(w.store, { newId: () => "w2" }).create({
      name: "Second",
      createdBy: "admin",
      now: 999,
    });

    const list = await listWorkshopSummaries(w.store);
    expect(list.map((s) => [s.id, s.teamCount])).toEqual([
      [second.id, 0],
      [w.workshop.id, 2],
    ]);
    expect(list[1]).toEqual({
      id: w.workshop.id,
      name: "First",
      joinCode: w.workshop.joinCode,
      status: "open",
      createdAt: 50,
      teamCount: 2,
    });
  });
});

describe("admin workshop detail", () => {
  it("returns null for an unknown workshop", async () => {
    const w = await createWorld();
    expect(await buildWorkshopDetail(w.store, "nope")).toBeNull();
  });

  it("builds team rows sorted by last activity, counting every message", async () => {
    const w = await createWorld();
    for (const [uid, name, at] of [
      ["u1", "Dana Levi", 1],
      ["u2", "Omer", 2],
      ["u3", "Noa", 3],
    ] as const) {
      await w.addStudent(uid, name, at);
    }
    const quiet = await w.team("Quiet", "u1", 500); // no messages: activity = createdAt 500
    const busy = await w.team("Busy", "u2", 100, ["u3"]);
    await w.say(busy, "m1", "u2", "hi", 1_000, "hello");
    await w.say(busy, "m2", "u3", "unanswered", 2_000); // no reply: still counted
    await w.store.set(
      projectPath(busy),
      {
        shortcutRequests: 2,
        stage: "define",
        artifacts: { persona: { content: "P", updatedAt: 3, version: 1 } },
      },
      { merge: true },
    );

    const detail = await buildWorkshopDetail(w.store, w.workshop.id);
    expect(detail?.workshop.teamCount).toBe(2);
    const rows = detail?.teams ?? [];
    expect(rows.map((r) => r.name)).toEqual(["Busy", "Quiet"]);
    expect(rows[0]).toEqual({
      teamId: busy.id,
      projectId: busy.projectId,
      name: "Busy",
      passwordSet: true,
      memberNames: ["Omer", "Noa"],
      members: [
        { uid: busy.members[0].uid, name: "Omer" },
        { uid: busy.members[1].uid, name: "Noa" },
      ],
      stage: "define",
      messageCount: 3,
      shortcutRequests: 2,
      lastActivityAt: 2_000,
      hasPersona: true,

      basedOnRealData: false,
    });
    expect(rows[1]).toMatchObject({
      teamId: quiet.id,
      messageCount: 0,
      lastActivityAt: 500,
      hasPersona: false,

      basedOnRealData: false,
      stage: "empathy",
    });
  });
});

describe("admin team detail", () => {
  it("returns the conversation with authors and the events, oldest first", async () => {
    const w = await createWorld();
    await w.addStudent("u1", "Dana", 1);
    const team = await w.team("Lions", "u1", 100);
    await w.say(team, "m2", "u1", "second", 3_000, "r2");
    await w.say(team, "m1", "u1", "first", 1_000, "r1");
    await w.event(team, "e2", {
      type: "artifact_saved",
      at: 3_001,
      authorUid: "u1",
      data: { type: "persona", version: 1 },
    });
    await w.event(team, "e1", {
      type: "message_sent",
      at: 1_000,
      authorUid: "u1",
      data: { stage: "empathy" },
    });

    const detail = await buildTeamDetail(w.store, team.id);
    expect(detail?.team).toEqual({
      id: team.id,
      workshopId: w.workshop.id,
      name: "Lions",
      passwordSet: true,
      members: [{ uid: "u1", name: "Dana", photoURL: null }],
    });
    expect(detail?.messages.map((m) => [m.id, m.authorName ?? null])).toEqual([
      ["m1", "Dana"],
      ["m1_r", null],
      ["m2", "Dana"],
      ["m2_r", null],
    ]);
    expect(detail?.events.map((e) => e.id)).toEqual(["e1", "e2"]);
    expect(detail?.project).toMatchObject({
      id: team.projectId,
      stage: "empathy",
      messageCount: 4,
    });
  });

  it("carries every saved artifact, read-only, as the team sees it", async () => {
    const w = await createWorld();
    await w.addStudent("u1", "Dana", 1);
    const team = await w.team("Lions", "u1", 100);
    const artifacts = {
      persona: { content: "Noa", updatedAt: 1, version: 1 },
      problem: {
        hmw: "איך נוכל",
        mainValue: "שקט",
        stakeholder: "סטודנטים",
        updatedAt: 2,
        version: 1,
      },
      values: {
        items: [{ value: "שקט", stakeholder: "סטודנטים", priority: 1 }],
        updatedAt: 3,
        version: 1,
      },
      ideas: {
        items: [{ id: "i1", text: "לוח מודעות", author: "team", authorName: "Dana", createdAt: 4 }],
        updatedAt: 4,
        version: 1,
      },
      ratings: {
        items: [
          {
            ideaId: "i1",
            desirability: "high",
            feasibility: "high",
            viability: "medium",
            innovation: "low",
            complexity: "low",
            ratedBy: "team",
          },
        ],
        updatedAt: 5,
        version: 1,
      },
      chosenIdea: { ideaId: "i1", justification: "כי", updatedAt: 6, version: 1 },
    };
    await w.store.set(projectPath(team), { artifacts }, { merge: true });
    const detail = await buildTeamDetail(w.store, team.id);
    expect(detail?.project.artifacts).toEqual(artifacts);
  });

  it("returns null for an unknown team", async () => {
    const w = await createWorld();
    expect(await buildTeamDetail(w.store, "nope")).toBeNull();
  });
});
