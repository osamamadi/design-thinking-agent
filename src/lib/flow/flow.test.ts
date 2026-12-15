// Student flow: consent -> join workshop -> create / join team (server logic against the memory
// store), request parsing and the next-step decision. The client helper is in client.test.ts.
import { describe, expect, it } from "vitest";
import type { Caller } from "@/lib/auth/session";
import { createMemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { fakeScrypt } from "@/lib/data/room-fixture";
import { createUserRepository } from "@/lib/data/users";
import { createWorkshopRepository } from "@/lib/data/workshops";
import { joinWorkshop, runTeamAction, saveConsent, type FlowDeps } from "./actions";
import { flowStep } from "./step";

const student = (n: number): Caller => ({
  uid: `u${n}`,
  role: "student",
  realRole: "student",
  name: `Student ${n}`,
  email: `s${n}@example.com`,
  photoURL: null,
});
const admin: Caller = { ...student(9), role: "admin", realRole: "admin" };

async function world() {
  const store = createMemoryStore();
  let id = 0;
  const deps: FlowDeps = { store, now: () => 1000, newId: () => `id${++id}`, hasher: fakeScrypt };
  const workshops = createWorkshopRepository(store);
  const open = await workshops.create({ name: "Spring", createdBy: "admin", now: 1 });
  const closed = await workshops.create({ name: "Old", createdBy: "admin", now: 1 });
  await workshops.setStatus(closed.id, "closed");
  const users = createUserRepository(store);
  return { store, deps, open, closed, user: (uid: string) => users.get(uid) };
}

describe("consent", () => {
  it("stores { agreed, at } and can be changed later", async () => {
    const w = await world();
    expect(await saveConsent(w.deps, student(1), { agreed: true })).toEqual({ ok: true });
    expect(w.store.dump()[paths.user("u1")]).toMatchObject({
      researchConsent: { agreed: true, at: 1000 },
    });
    await saveConsent({ ...w.deps, now: () => 2000 }, student(1), { agreed: false });
    expect((await w.user("u1"))?.researchConsent).toEqual({ agreed: false, at: 2000 });
  });
});

describe("join workshop", () => {
  it("sets activeWorkshop for a valid code (typed loosely)", async () => {
    const w = await world();
    const typed = ` ${w.open.joinCode.slice(0, 3)}-${w.open.joinCode.slice(3)}`;
    const result = await joinWorkshop(w.deps, student(1), { joinCode: typed });
    expect(result).toEqual({ ok: true, workshop: { id: w.open.id, name: "Spring" } });
    expect((await w.user("u1"))?.activeWorkshop).toEqual({ id: w.open.id, name: "Spring" });
  });

  it("wrong code, closed workshop, admin", async () => {
    const w = await world();
    const wrong = [w.open.joinCode, w.closed.joinCode].includes("999999") ? "999998" : "999999";
    expect(await joinWorkshop(w.deps, student(1), { joinCode: wrong })).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await joinWorkshop(w.deps, student(1), { joinCode: "ZZZZZZ" })).toEqual({
      ok: false,
      code: "invalid_request",
    });
    expect(await joinWorkshop(w.deps, student(1), { joinCode: w.closed.joinCode })).toEqual({
      ok: false,
      code: "workshop_closed",
    });
    expect(await joinWorkshop(w.deps, admin, { joinCode: w.open.joinCode })).toEqual({
      ok: false,
      code: "forbidden",
    });
    expect(w.store.dump()[paths.user("u1")]).toBeUndefined();
  });
});

describe("team action", () => {
  async function joined() {
    const w = await world();
    for (const n of [1, 2, 3, 4, 5]) {
      await joinWorkshop(w.deps, student(n), { joinCode: w.open.joinCode });
    }
    return w;
  }
  const create = (name: string) => ({ action: "create", name, password: "Lions-42" }) as const;

  it("needs a workshop first, and is for students only", async () => {
    const w = await world();
    expect(await runTeamAction(w.deps, student(1), create("Lions"))).toEqual({
      ok: false,
      code: "no_workshop",
    });
    expect(await runTeamAction(w.deps, admin, create("Lions"))).toEqual({
      ok: false,
      code: "forbidden",
    });
  });

  it("create -> team + project (no code returned); others join by id + password; full at 4", async () => {
    const w = await joined();
    const created = await runTeamAction(w.deps, student(1), create("Lions"));
    if (!created.ok) throw new Error(created.code);
    expect(Object.keys(created).sort()).toEqual(["ok", "projectId", "teamId"]);
    const team = w.store.dump()[paths.team(created.teamId)];
    expect(team).toMatchObject({
      name: "Lions",
      passwordSet: true,
      memberIds: ["u1"],
      members: [{ uid: "u1", name: "Student 1", photoURL: null }],
      projectId: created.projectId,
      dailyReplies: { day: "", count: 0 },
    });
    expect(w.store.dump()[paths.project({ projectId: created.projectId })]).toMatchObject({
      title: "Lions",
      memberIds: ["u1"],
      stage: "empathy",
      replyInProgress: null,
    });

    const join = { action: "join", teamId: created.teamId, password: " Lions-42 " } as const;
    for (const n of [2, 3, 4]) {
      expect(await runTeamAction(w.deps, student(n), join)).toEqual(created);
    }
    // Joining again is fine; a fifth member is refused.
    expect(await runTeamAction(w.deps, student(2), join)).toEqual(created);
    expect(await runTeamAction(w.deps, student(5), join)).toEqual({
      ok: false,
      code: "team_full",
    });
    // One team per workshop.
    expect(await runTeamAction(w.deps, student(2), create("Tigers"))).toEqual({
      ok: false,
      code: "already_in_team",
    });
  });

  it("wrong_password; invalid_password; a room of another workshop is not_found", async () => {
    const w = await joined();
    const created = await runTeamAction(w.deps, student(1), create("Lions"));
    if (!created.ok) throw new Error(created.code);
    const body = { action: "join", teamId: created.teamId, password: "lions-42" } as const;
    expect(await runTeamAction(w.deps, student(2), body)).toEqual({
      ok: false,
      code: "wrong_password",
    });
    expect(await runTeamAction(w.deps, student(2), { ...body, password: "abc" })).toEqual({
      ok: false,
      code: "invalid_password",
    });
    expect(
      await runTeamAction(w.deps, student(3), { action: "create", name: "X", password: "abc" }),
    ).toEqual({ ok: false, code: "invalid_password" });

    const other = await createWorkshopRepository(w.store).create({
      name: "Other",
      createdBy: "admin",
      now: 1,
    });
    await joinWorkshop(w.deps, student(9), { joinCode: other.joinCode });
    const elsewhere = await runTeamAction(w.deps, student(9), create("X"));
    if (!elsewhere.ok) throw new Error(elsewhere.code);
    const join = { action: "join", teamId: elsewhere.teamId, password: "Lions-42" } as const;
    expect(await runTeamAction(w.deps, student(1), join)).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  it("set_password: members only; a new password replaces the old one", async () => {
    const w = await joined();
    const created = await runTeamAction(w.deps, student(1), create("Lions"));
    if (!created.ok) throw new Error(created.code);
    const set = (n: number, password: string) =>
      runTeamAction(w.deps, student(n), { action: "set_password", password });
    expect(await set(2, "takeover")).toEqual({ ok: false, code: "not_in_team" });
    expect(await set(1, "abc")).toEqual({ ok: false, code: "invalid_password" });
    expect(await set(1, "brand-new")).toEqual(created);
    const join = (password: string) =>
      runTeamAction(w.deps, student(2), { action: "join", teamId: created.teamId, password });
    expect(await join("Lions-42")).toEqual({ ok: false, code: "wrong_password" });
    expect(await join("brand-new")).toEqual(created);
  });
});

describe("flowStep", () => {
  const base = { sessionChecked: true, teamStatus: "ready" as const, hasTeam: false };
  const user = { role: "student" as const, researchConsent: null };

  it("walks consent -> team -> ready (no workshop step); admin is always ready", () => {
    expect(flowStep({ ...base, user: null }).status).toBe("loading");
    expect(flowStep({ ...base, user }).step).toBe("consent");
    expect(flowStep({ ...base, sessionChecked: false, user }).status).toBe("loading");
    const consented = { ...user, researchConsent: { agreed: false, at: 1 } };
    expect(flowStep({ ...base, user: consented })).toEqual({ status: "ready", step: "team" });
    // The rooms list waits for /api/session (it creates the default workshop).
    expect(flowStep({ ...base, sessionChecked: false, user: consented })).toEqual({
      status: "loading",
      step: "team",
    });
    expect(flowStep({ ...base, teamStatus: "loading", user: consented }).status).toBe("loading");
    expect(flowStep({ ...base, hasTeam: true, user: consented })).toEqual({
      status: "ready",
      step: "ready",
    });
    expect(flowStep({ ...base, user: { ...user, role: "admin" } }).step).toBe("ready");
  });
});
