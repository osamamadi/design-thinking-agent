// Student flow: consent -> join workshop -> create / join team (server logic against the memory
// store), request parsing, the client helper and the next-step decision.
import { describe, expect, it } from "vitest";
import type { Caller } from "@/lib/auth/session";
import { createMemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { createUserRepository } from "@/lib/data/users";
import { createWorkshopRepository } from "@/lib/data/workshops";
import { joinWorkshop, runTeamAction, saveConsent, type FlowDeps } from "./actions";
import {
  FLOW_ERROR_STATUS,
  parseConsentBody,
  parseJoinWorkshopBody,
  parseTeamActionBody,
} from "./body";
import { acceptFlow, postFlow } from "./client";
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
  const deps: FlowDeps = { store, now: () => 1000, newId: () => `id${++id}` };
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
    const typed = ` ${w.open.joinCode.toLowerCase().slice(0, 3)}-${w.open.joinCode.slice(3)}`;
    const result = await joinWorkshop(w.deps, student(1), { joinCode: typed });
    expect(result).toEqual({ ok: true, workshop: { id: w.open.id, name: "Spring" } });
    expect((await w.user("u1"))?.activeWorkshop).toEqual({ id: w.open.id, name: "Spring" });
  });

  it("wrong code, closed workshop, staff/admin", async () => {
    const w = await world();
    expect(await joinWorkshop(w.deps, student(1), { joinCode: "ZZZZZZ" })).toEqual({
      ok: false,
      code: "not_found",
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

  it("needs a workshop first, and is for students only", async () => {
    const w = await world();
    const body = { action: "create", name: "Lions" } as const;
    expect(await runTeamAction(w.deps, student(1), body)).toEqual({
      ok: false,
      code: "no_workshop",
    });
    expect(await runTeamAction(w.deps, admin, body)).toEqual({ ok: false, code: "forbidden" });
  });

  it("create -> team + project; others join by code; idempotent; full at 4", async () => {
    const w = await joined();
    const created = await runTeamAction(w.deps, student(1), { action: "create", name: "Lions" });
    if (!created.ok) throw new Error(created.code);
    const team = w.store.dump()[paths.team(created.teamId)];
    expect(team).toMatchObject({
      name: "Lions",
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

    const code = String(team.teamCode).toLowerCase();
    for (const n of [2, 3, 4]) {
      expect(await runTeamAction(w.deps, student(n), { action: "join", teamCode: code })).toEqual(
        created,
      );
    }
    // Joining again is fine; a fifth member is refused.
    expect(await runTeamAction(w.deps, student(2), { action: "join", teamCode: code })).toEqual(
      created,
    );
    expect(await runTeamAction(w.deps, student(5), { action: "join", teamCode: code })).toEqual({
      ok: false,
      code: "team_full",
    });
    // One team per workshop.
    expect(await runTeamAction(w.deps, student(2), { action: "create", name: "Tigers" })).toEqual({
      ok: false,
      code: "already_in_team",
    });
  });

  it("a wrong code, or a team of another workshop, is not_found", async () => {
    const w = await joined();
    expect(await runTeamAction(w.deps, student(1), { action: "join", teamCode: "ZZZZZ" })).toEqual({
      ok: false,
      code: "not_found",
    });

    const other = await createWorkshopRepository(w.store).create({
      name: "Other",
      createdBy: "admin",
      now: 1,
    });
    await joinWorkshop(w.deps, student(9), { joinCode: other.joinCode });
    const elsewhere = await runTeamAction(w.deps, student(9), { action: "create", name: "X" });
    if (!elsewhere.ok) throw new Error(elsewhere.code);
    const code = String(w.store.dump()[paths.team(elsewhere.teamId)].teamCode);
    expect(await runTeamAction(w.deps, student(1), { action: "join", teamCode: code })).toEqual({
      ok: false,
      code: "not_found",
    });
  });
});

describe("request bodies", () => {
  it("parses and normalises", () => {
    expect(parseConsentBody({ agreed: false })).toEqual({ agreed: false });
    expect(parseConsentBody({ agreed: "yes" })).toBeNull();
    expect(parseJoinWorkshopBody({ joinCode: " abc-def " })).toEqual({ joinCode: "abc-def" });
    expect(parseJoinWorkshopBody({ joinCode: "" })).toBeNull();
    expect(parseTeamActionBody({ action: "create", name: "  The   Lions " })).toEqual({
      action: "create",
      name: "The Lions",
    });
    expect(parseTeamActionBody({ action: "create", name: "x".repeat(41) })).toBeNull();
    expect(parseTeamActionBody({ action: "join", teamCode: "abcde" })).toEqual({
      action: "join",
      teamCode: "abcde",
    });
    expect(parseTeamActionBody({ action: "leave" })).toBeNull();
    expect(FLOW_ERROR_STATUS).toMatchObject({ team_full: 409, not_found: 404, forbidden: 403 });
  });
});

describe("postFlow (client)", () => {
  const token = async () => "t";
  const respond = (status: number, body: unknown) => async () =>
    new Response(JSON.stringify(body), { status });

  it("returns the payload, the server code, or a status-mapped code; never throws", async () => {
    let seen: RequestInit | undefined;
    const ok = await postFlow(
      "/api/team",
      { action: "join", teamCode: "X" },
      token,
      acceptFlow.team,
      async (_p, init) => {
        seen = init;
        return new Response(JSON.stringify({ ok: true, teamId: "t1", projectId: "p1" }));
      },
    );
    expect(ok).toEqual({ ok: true, teamId: "t1", projectId: "p1" });
    expect(new Headers(seen?.headers).get("Authorization")).toBe("Bearer t");

    expect(
      await postFlow(
        "/api/team",
        {},
        token,
        acceptFlow.team,
        respond(409, { ok: false, code: "team_full" }),
      ),
    ).toEqual({ ok: false, code: "team_full" });
    expect(
      await postFlow("/api/consent", {}, token, acceptFlow.empty, respond(403, "nope")),
    ).toEqual({
      ok: false,
      code: "forbidden",
    });
    expect(
      await postFlow("/api/consent", {}, token, acceptFlow.empty, async () => {
        throw new TypeError("offline");
      }),
    ).toEqual({ ok: false, code: "unknown" });
    expect(await postFlow("/api/session", {}, async () => null, acceptFlow.session)).toEqual({
      ok: false,
      code: "unauthorized",
    });
  });
});

describe("flowStep", () => {
  const base = { sessionChecked: true, teamStatus: "ready" as const, hasTeam: false };
  const user = { role: "student" as const, researchConsent: null, activeWorkshop: null };

  it("walks consent -> workshop -> team -> ready; staff and admin are always ready", () => {
    expect(flowStep({ ...base, user: null }).status).toBe("loading");
    expect(flowStep({ ...base, user }).step).toBe("consent");
    expect(flowStep({ ...base, sessionChecked: false, user }).status).toBe("loading");
    const consented = { ...user, researchConsent: { agreed: false, at: 1 } };
    expect(flowStep({ ...base, user: consented }).step).toBe("workshop");
    const inWorkshop = { ...consented, activeWorkshop: { id: "w1", name: "W" } };
    expect(flowStep({ ...base, user: inWorkshop })).toEqual({ status: "ready", step: "team" });
    expect(flowStep({ ...base, teamStatus: "loading", user: inWorkshop }).status).toBe("loading");
    expect(flowStep({ ...base, hasTeam: true, user: inWorkshop })).toEqual({
      status: "ready",
      step: "ready",
    });
    expect(flowStep({ ...base, user: { ...user, role: "staff" } }).step).toBe("ready");
    expect(flowStep({ ...base, user: { ...user, role: "admin" } }).step).toBe("ready");
  });
});
