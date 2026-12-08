import { describe, expect, it } from "vitest";
import { toMessage, toProject, toProjectEvent, toUserProfile } from "./convert";
import { toTeam, toWorkshop } from "./convert-team";
import { newProjectDoc } from "./projects";
import { newUserDoc } from "./users";

const base = { teamId: "t1", workshopId: "w1", memberIds: ["u1"], title: "Team", now: 50 };

describe("toProject", () => {
  it("fills defaults for a sparse document", () => {
    const sparse = { title: "t", createdAt: 100, updatedAt: 200, messageCount: 4, xp: 6 };
    expect(toProject("p1", sparse)).toEqual({
      id: "p1",
      teamId: "",
      workshopId: "",
      memberIds: [],
      title: "t",
      createdAt: 100,
      updatedAt: 200,
      messageCount: 4,
      stage: "empathy",
      stageEnteredAt: 100,
      stageHistory: [],
      completedStages: [],
      questionsAnsweredInStage: 0,
      messagesInStage: 0,
      artifacts: {},
      evidence: null,
      pendingTransition: null,
      shortcutRequests: 0,
      xp: 6,
      replyInProgress: null,
      memberActivity: {},

      brief: null,

      briefOriginAskedAt: null,
    });
  });

  it("reads the stage fields and drops malformed entries", () => {
    const project = toProject("p1", {
      createdAt: 100,
      stage: "define",
      stageEnteredAt: { toMillis: () => 300 },
      stageHistory: [
        { from: "empathy", to: "define", at: 300, initiatedBy: "agent", messagesInStage: 12 },
        { from: "nowhere", to: "define", at: 1 },
        "junk",
      ],
      completedStages: ["empathy", "bogus"],
      questionsAnsweredInStage: 3,
      messagesInStage: 6,
      artifacts: { persona: { content: "Noa", updatedAt: { toMillis: () => 250 } }, other: 1 },
      pendingTransition: { to: "ideate-divergent", reason: "ready", suggestedAt: 400 },
      shortcutRequests: 2,
    });
    expect(project).toMatchObject({
      stage: "define",
      stageEnteredAt: 300,
      stageHistory: [
        { from: "empathy", to: "define", at: 300, initiatedBy: "agent", messagesInStage: 12 },
      ],
      completedStages: ["empathy"],
      questionsAnsweredInStage: 3,
      messagesInStage: 6,
      // A Phase 2 persona has no version: it counts as the first save.
      artifacts: { persona: { content: "Noa", updatedAt: 250, version: 1 } },
      pendingTransition: { to: "ideate-divergent", reason: "ready", suggestedAt: 400 },
      shortcutRequests: 2,
    });
    expect(toProject("p1", { pendingTransition: { to: "mars" } }).pendingTransition).toBeNull();
  });

  it("reads team fields, the reply lock and member activity", () => {
    const project = toProject("p1", {
      ...newProjectDoc(base),
      memberIds: ["u1", 7, "u2"],
      artifacts: { persona: { content: "Noa", updatedAt: 1, version: 3 } },
      replyInProgress: { messageId: "m1", authorUid: "u1", startedAt: { toMillis: () => 70 } },
      memberActivity: { u1: 60, u2: { toMillis: () => 65 } },
    });
    expect(project).toMatchObject({
      teamId: "t1",
      workshopId: "w1",
      memberIds: ["u1", "u2"],
      artifacts: { persona: { version: 3 } },
      replyInProgress: { messageId: "m1", authorUid: "u1", startedAt: 70 },
      memberActivity: { u1: 60, u2: 65 },
    });
    expect(toProject("p1", { replyInProgress: { authorUid: "u1" } }).replyInProgress).toBeNull();
  });

  it("a new project starts at empathy with empty stage state, no lock and no activity", () => {
    expect(toProject("p1", newProjectDoc(base))).toMatchObject({
      title: "Team",
      memberIds: ["u1"],
      stage: "empathy",
      stageEnteredAt: 50,
      stageHistory: [],
      completedStages: [],
      questionsAnsweredInStage: 0,
      messagesInStage: 0,
      artifacts: {},
      pendingTransition: null,
      shortcutRequests: 0,
      replyInProgress: null,
      memberActivity: {},
    });
  });
});

describe("toMessage", () => {
  it("keeps the author on student messages only", () => {
    const doc = { text: "hi", createdAt: 1, authorUid: "u1", authorName: "Dana Levi" };
    expect(toMessage("m1", { ...doc, role: "student" })).toEqual({
      id: "m1",
      role: "student",
      text: "hi",
      createdAt: 1,
      status: "complete",
      authorUid: "u1",
      authorName: "Dana Levi",
      // An older message without the field reads as "no brief".
      briefVersionId: null,
    });
    const reply = toMessage("m1_r", { ...doc, role: "companion", briefVersionId: "v1" });
    expect(reply).not.toHaveProperty("authorUid");
    expect(reply).not.toHaveProperty("authorName");
    expect(reply.briefVersionId).toBe("v1");
  });
});

describe("Phase 5 fields on older documents", () => {
  it("project: no brief, never asked; evidence without origin is from the chat", () => {
    const old = toProject("p1", {
      createdAt: 1,
      evidence: { source: "interviews", recordedAt: 5 },
      stageHistory: [{ from: "empathy", to: "define", at: 3, initiatedBy: "agent" }],
    });
    expect(old.brief).toBeNull();
    expect(old.briefOriginAskedAt).toBeNull();
    expect(old.evidence).toEqual({ source: "interviews", recordedAt: 5, origin: "chat" });
    expect(old.stageHistory[0].briefVersionId).toBeNull();
  });

  it("project: reads the brief pointer, the origin time and brief evidence", () => {
    const project = toProject("p1", {
      brief: {
        versionId: "v2",
        versionNumber: 2,
        savedAt: { toMillis: () => 40 },
        qualifies: true,
      },
      briefOriginAskedAt: { toMillis: () => 90 },
      evidence: { source: "data", recordedAt: 40, origin: "brief" },
    });
    expect(project.brief).toEqual({
      versionId: "v2",
      versionNumber: 2,
      savedAt: 40,
      qualifies: true,
    });
    expect(project.briefOriginAskedAt).toBe(90);
    expect(project.evidence?.origin).toBe("brief");
    expect(toProject("p1", { brief: { versionNumber: 1 } }).brief).toBeNull();
    expect(toProject("p1", { brief: null }).brief).toBeNull();
  });
});

describe("toProjectEvent", () => {
  it("keeps scalar data and drops unknown types", () => {
    expect(
      toProjectEvent("e1", {
        type: "message_sent",
        at: 5,
        authorUid: "u1",
        data: { stage: "empathy", length: 12, pasted: false, nested: { x: 1 }, bad: NaN },
      }),
    ).toEqual({
      id: "e1",
      type: "message_sent",
      at: 5,
      authorUid: "u1",
      data: { stage: "empathy", length: 12, pasted: false },
    });
    expect(toProjectEvent("e2", { type: "transition_suggested", at: 1 })?.authorUid).toBeNull();
    expect(toProjectEvent("e3", { type: "hacked", at: 1 })).toBeNull();
  });
});

describe("toUserProfile", () => {
  it("a new user is a student with no consent and no workshop", () => {
    const seed = { displayName: "Dana", email: "d@x.com", photoURL: null };
    expect(toUserProfile("u1", newUserDoc(seed, 1))).toMatchObject({
      role: "student",
      researchConsent: null,
      activeWorkshop: null,
    });
  });

  it("reads role, consent and the active workshop; rejects unknown roles", () => {
    expect(
      toUserProfile("u1", {
        role: "admin",
        researchConsent: { agreed: false, at: 9 },
        activeWorkshop: { id: "w1", name: "Spring" },
      }),
    ).toMatchObject({
      role: "admin",
      researchConsent: { agreed: false, at: 9 },
      activeWorkshop: { id: "w1", name: "Spring" },
    });
    const odd = toUserProfile("u1", {
      role: "root",
      researchConsent: { agreed: "yes" },
      activeWorkshop: { name: "x" },
    });
    expect(odd).toMatchObject({ role: "student", researchConsent: null, activeWorkshop: null });
  });
});

describe("toTeam / toWorkshop", () => {
  it("reads teams with members and drops malformed members", () => {
    expect(
      toTeam("t1", {
        workshopId: "w1",
        name: "Lions",
        teamCode: "ABCDE", // an old room code: ignored
        passwordSet: true,
        memberIds: ["u1"],
        members: [{ uid: "u1", name: "Dana", photoURL: "" }, { name: "no uid" }],
        projectId: "p1",
        createdBy: "u1",
        createdAt: { toMillis: () => 3 },
      }),
    ).toEqual({
      id: "t1",
      workshopId: "w1",
      name: "Lions",
      passwordSet: true,
      memberIds: ["u1"],
      members: [{ uid: "u1", name: "Dana", photoURL: null }],
      projectId: "p1",
      dailyReplies: { day: "", count: 0 },
      workshopClosed: false, // missing = open
      createdBy: "u1",
      createdAt: 3,
    });
    expect(toTeam("t1", {}).passwordSet).toBe(false); // missing or not true = not set
    expect(toTeam("t1", { passwordSet: "yes" }).passwordSet).toBe(false);
    expect(toTeam("t1", { dailyReplies: { day: "2026-11-25", count: 7 } }).dailyReplies).toEqual({
      day: "2026-11-25",
      count: 7,
    });
  });

  it("a workshop is open unless it says closed", () => {
    expect(toWorkshop("w1", { name: "W", joinCode: "ABCDEF" }).status).toBe("open");
    expect(toWorkshop("w1", { status: "closed" }).status).toBe("closed");
  });
});
