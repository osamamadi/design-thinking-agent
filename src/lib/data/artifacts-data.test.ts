import { describe, expect, it } from "vitest";
import type { Artifacts } from "@/lib/types";
import { toProject } from "./convert";
import { toArtifacts } from "./convert-artifacts";
import { createEventRepository, eventIds } from "./events";
import { createMemoryStore } from "./memory-store";
import { paths } from "./paths";
import { newProjectDoc } from "./projects";
import { completeTurn } from "./turns";

const ref = { projectId: "p1" };
const seed = { displayName: "Dana Levi", email: null, photoURL: null };
const HMW = "איך נוכל לעזור לסטודנטים שעובדים בערב למצוא מקום שקט ללמוד בקמפוס אחרי שמונה?";

const full: Artifacts = {
  persona: { content: "Noa", updatedAt: 1, version: 2 },
  problem: { hmw: HMW, mainValue: "שקט", stakeholder: "סטודנטים", updatedAt: 2, version: 1 },
  values: {
    items: [{ value: "שקט", stakeholder: "סטודנטים", priority: 1 }],
    updatedAt: 3,
    version: 4,
  },
  ideas: {
    items: [
      { id: "i1", text: "לוח מודעות", author: "team", authorName: "Dana", createdAt: 4 },
      { id: "i2", text: "רובוט קפה", author: "companion", createdAt: 5 },
    ],
    updatedAt: 5,
    version: 2,
  },
  ratings: {
    items: [
      {
        ideaId: "i1",
        desirability: "high",
        feasibility: "medium",
        viability: "low",
        innovation: "high",
        complexity: "low",
        ratedBy: "team",
      },
    ],
    updatedAt: 6,
    version: 1,
  },
  chosenIdea: { ideaId: "i1", justification: "כי", updatedAt: 7, version: 1 },
};

describe("toArtifacts", () => {
  it("round-trips every artifact", () => {
    expect(toArtifacts(JSON.parse(JSON.stringify(full)))).toEqual(full);
  });

  it("drops malformed entries instead of guessing", () => {
    const raw = {
      problem: { mainValue: "x" },
      values: {
        items: [{ value: "שקט" }, { value: "a", stakeholder: "b", priority: 2 }],
        version: 1,
      },
      ideas: { items: [{ id: "i1", text: "x", author: "teacher" }, "junk"] },
      ratings: { items: [{ ideaId: "i1", desirability: "huge" }] },
      chosenIdea: { justification: "x" },
    };
    expect(toArtifacts(raw)).toEqual({
      values: { items: [{ value: "a", stakeholder: "b", priority: 2 }], updatedAt: 0, version: 1 },
      ideas: { items: [], updatedAt: 0, version: 1 },
      ratings: { items: [], updatedAt: 0, version: 1 },
    });
    expect(toArtifacts(null)).toEqual({});
  });

  it("event ids: one per artifact type per reply, persona keeps its old id", () => {
    expect(eventIds.artifactSaved("m1_r")).toBe("artifact_saved-m1_r");
    expect(eventIds.artifactSaved("m1_r", "ideas")).toBe("artifact_saved-ideas-m1_r");
  });
});

describe("completeTurn saves Phase 4 artifacts", () => {
  const store = (fields: Record<string, unknown>) =>
    createMemoryStore({
      [paths.project(ref)]: {
        ...newProjectDoc({ teamId: "t1", workshopId: "w1", memberIds: ["u1"], title: "T", now: 1 }),
        ...fields,
      },
    });

  it("merges new artifacts, keeps the old ones, writes artifact_saved and unlocks the badge", async () => {
    const s = store({
      stage: "define",
      artifacts: { persona: { content: "Noa", updatedAt: 1, version: 1 } },
    });
    const result = await completeTurn(s, {
      ref,
      uid: "u1",
      studentMessageId: "m1",
      studentText: HMW,
      companionText: "מה עוד?",
      status: "complete",
      userSeed: seed,
      now: 100,
      recentStudentTexts: [HMW],
      recentStudentMessages: [{ text: HMW, authorName: "Dana Levi" }],
      toolCalls: [
        {
          name: "update_artifact",
          args: { type: "problem", hmw: HMW, mainValue: "מקום שקט ללמוד", stakeholder: "סטודנטים" },
        },
        {
          name: "update_artifact",
          args: { type: "values", value: "מקום שקט", stakeholder: "סטודנטים", priority: "1" },
        },
      ],
    });
    expect(result.tools?.ignored).toEqual([]);
    expect(result.unlockedBadges).toEqual(["first-answer", "problem-defined"]);
    const project = toProject("p1", s.dump()[paths.project(ref)]);
    expect(project.artifacts.persona?.content).toBe("Noa");
    expect(project.artifacts.problem).toMatchObject({ hmw: HMW, version: 1, updatedAt: 100 });
    expect(project.artifacts.values?.items).toHaveLength(1);
    const events = await createEventRepository(s).list(ref);
    expect(events.filter((e) => e.type === "artifact_saved").map((e) => e.data)).toEqual([
      { type: "problem", version: 1 },
      { type: "values", version: 1 },
    ]);
    const user = s.dump()[paths.user("u1")] as { badges: Record<string, unknown> };
    expect(Object.keys(user.badges)).toEqual(["first-answer", "problem-defined"]);
  });

  it("a member who did not write the problem unlocks the badge on their next turn", async () => {
    const s = store({ stage: "define", artifacts: { problem: full.problem } });
    const result = await completeTurn(s, {
      ref,
      uid: "u2",
      studentMessageId: "m2",
      studentText: "כן",
      companionText: "?",
      status: "complete",
      userSeed: seed,
      now: 100,
    });
    expect(result.unlockedBadges).toContain("problem-defined");
  });
});
