// The REAL rooms route handlers (GET /api/rooms, POST /api/team, POST /api/workshop/join,
// POST /api/admin/teams/[id]/members and /password) with Firebase Admin mocked: token -> decoded token,
// admin store -> memory store (same pattern as src/lib/auth/view-as-routes.test.ts).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryStore, type MemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { createWorkshopRepository } from "@/lib/data/workshops";
import type { Workshop } from "@/lib/types";

const mocks = vi.hoisted(() => ({
  store: null as unknown,
  tokens: new Map<string, { uid: string; email: string; email_verified: boolean; name: string }>(),
}));

vi.mock("@/lib/firebase/admin", () => ({
  getAdminDb: () => ({}),
  getAdminAuth: () => ({
    verifyIdToken: async (token: string) => {
      const decoded = mocks.tokens.get(token);
      if (!decoded) throw new Error("bad token");
      return decoded;
    },
  }),
}));
vi.mock("@/lib/data/admin-store", () => ({ createAdminStore: () => mocks.store }));

const roomsRoute = await import("@/app/api/rooms/route");
const teamRoute = await import("@/app/api/team/route");
const joinRoute = await import("@/app/api/workshop/join/join-handler");
const membersRoute = await import("@/app/api/admin/teams/[id]/members/route");
const passwordRoute = await import("@/app/api/admin/teams/[id]/password/route");

const PW = "Lions-42";

function req(path: string, token: string, body?: object) {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (body) headers["Content-Type"] = "application/json";
  return new Request(`http://test${path}`, {
    method: body ? "POST" : "GET",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}
const json = async (response: Response) => ({
  status: response.status,
  cache: response.headers.get("Cache-Control"),
  body: (await response.json()) as Record<string, unknown>,
});
const params = (id: string) => ({ params: Promise.resolve({ id }) });

let store: MemoryStore;
let workshop: Workshop;

beforeEach(async () => {
  vi.stubEnv("ADMIN_EMAILS", "boss@example.com");
  vi.spyOn(console, "error").mockImplementation(() => {});
  store = createMemoryStore();
  mocks.store = store;
  mocks.tokens.set("admin", {
    uid: "boss",
    email: "boss@example.com",
    email_verified: true,
    name: "Boss",
  });
  for (const n of [1, 2, 3]) {
    mocks.tokens.set(`kid${n}`, {
      uid: `k${n}`,
      email: `k${n}@example.com`,
      email_verified: true,
      name: `Kid${n} Family`,
    });
  }
  workshop = await createWorkshopRepository(store).create({
    name: "Spring",
    createdBy: "boss",
    now: 1,
  });
});

const enter = (token: string, joinCode = workshop.joinCode) =>
  joinRoute.POST(req("/api/workshop/join", token, { joinCode }));
const team = (token: string, body: object) => teamRoute.POST(req("/api/team", token, body));

describe("rooms routes", () => {
  it("join workshop -> create room (password) -> list -> join with password -> leave", async () => {
    expect((await json(await enter("kid1"))).status).toBe(200);
    expect((await json(await enter("kid2"))).status).toBe(200);
    expect(await json(await enter("kid3", "12ab"))).toMatchObject({
      status: 400,
      body: { code: "invalid_request" },
    });

    expect(await json(await team("kid1", { action: "create", name: "Lions" }))).toMatchObject({
      status: 400,
      body: { code: "invalid_request" }, // no password at all
    });
    expect(
      await json(await team("kid1", { action: "create", name: "Lions", password: "abc" })),
    ).toMatchObject({ status: 400, body: { code: "invalid_password" } });
    const created = await json(
      await team("kid1", { action: "create", name: "Lions", password: PW }),
    );
    expect(created).toMatchObject({ status: 200, cache: "no-store", body: { ok: true } });
    expect(Object.keys(created.body).sort()).toEqual(["ok", "projectId", "teamId"]);
    const teamId = String(created.body.teamId);

    const list = await json(await roomsRoute.GET(req("/api/rooms", "kid2")));
    expect(list).toMatchObject({
      status: 200,
      cache: "no-store",
      body: { ok: true, rooms: [{ id: teamId, name: "Lions", firstNames: ["Kid1"], open: true }] },
    });

    expect(
      await json(await team("kid2", { action: "join", teamId, password: "wrong-one" })),
    ).toMatchObject({ status: 403, body: { ok: false, code: "wrong_password" } });
    expect(
      await json(await team("kid2", { action: "join", teamId, password: "abc" })),
    ).toMatchObject({ status: 400, body: { ok: false, code: "invalid_password" } });
    expect(await json(await team("kid2", { action: "join", teamId, password: PW }))).toMatchObject({
      status: 200,
      body: { ok: true, teamId },
    });
    expect(
      await json(await team("kid2", { action: "set_password", password: "changed-1" })),
    ).toMatchObject({ status: 200, body: { ok: true, teamId } });
    expect(await json(await team("kid2", { action: "leave" }))).toMatchObject({
      status: 200,
      body: { ok: true, teamId, deleted: false },
    });
    expect(
      await json(await team("kid2", { action: "set_password", password: "changed-2" })),
    ).toMatchObject({ status: 409, body: { code: "not_in_team" } });
    expect(await json(await roomsRoute.GET(req("/api/rooms", "kid3")))).toMatchObject({
      status: 409,
      body: { code: "no_workshop" },
    });
    expect((await json(await roomsRoute.GET(req("/api/rooms", "admin")))).status).toBe(403);
  });

  it("a room without a password is 409 room_not_open until the admin sets one", async () => {
    await enter("kid1");
    await enter("kid2");
    const teamId = String(
      (await json(await team("kid1", { action: "create", name: "Old", password: PW }))).body.teamId,
    );
    await store.set(paths.team(teamId), { passwordSet: false }, { merge: true }); // as migrated
    await store.delete(paths.roomSecret(teamId));
    expect(await json(await team("kid2", { action: "join", teamId, password: PW }))).toMatchObject({
      status: 409,
      body: { code: "room_not_open" },
    });
    const reset = (token: string, id: string, body: object) =>
      passwordRoute.POST(req(`/api/admin/teams/${id}/password`, token, body), params(id));
    expect(await json(await reset("kid1", teamId, { password: "admin-set" }))).toMatchObject({
      status: 404,
      body: { code: "not_found" },
    });
    expect(await json(await reset("admin", teamId, { password: "abc" }))).toMatchObject({
      status: 400,
      body: { code: "invalid_password" },
    });
    expect(await json(await reset("admin", teamId, {}))).toMatchObject({
      status: 400,
      body: { code: "invalid_request" },
    });
    expect(await json(await reset("admin", "missing", { password: "admin-set" }))).toMatchObject({
      status: 404,
      body: { code: "not_found" },
    });
    expect(await json(await reset("admin", teamId, { password: "admin-set" }))).toEqual({
      status: 200,
      cache: "no-store",
      body: { ok: true },
    });
    expect(
      await json(await team("kid2", { action: "join", teamId, password: "admin-set" })),
    ).toMatchObject({ status: 200, body: { ok: true, teamId } });
  });

  it("a room name already used in the workshop is 409 name_taken (case and spaces ignored)", async () => {
    await enter("kid1");
    await enter("kid2");
    expect(
      (await json(await team("kid1", { action: "create", name: "Lions", password: PW }))).status,
    ).toBe(200);
    expect(
      await json(await team("kid2", { action: "create", name: "  LIONS ", password: PW })),
    ).toMatchObject({ status: 409, cache: "no-store", body: { ok: false, code: "name_taken" } });
  });

  it("throttled answers are 429 with retryAfterSec and Retry-After", async () => {
    const wrong = workshop.joinCode === "999999" ? "999998" : "999999";
    for (let i = 0; i < 5; i++) expect((await enter("kid1", wrong)).status).toBe(404);
    const locked = await enter("kid1");
    expect(locked.status).toBe(429);
    expect(Number(locked.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(await locked.json()).toMatchObject({ code: "too_many_attempts" });
  });

  it("admin members: remove / move; non-admins get 404", async () => {
    await enter("kid1");
    await enter("kid2");
    const a = (await json(await team("kid1", { action: "create", name: "A", password: PW }))).body;
    const b = (await json(await team("kid2", { action: "create", name: "B", password: PW }))).body;
    const members = (token: string, teamId: string, body: object) =>
      membersRoute.POST(req(`/api/admin/teams/${teamId}/members`, token, body), params(teamId));

    const asStudent = await json(
      await members("kid1", String(a.teamId), { action: "remove", uid: "k1" }),
    );
    expect(asStudent).toMatchObject({ status: 404, body: { code: "not_found" } });
    expect(
      await json(await members("admin", String(a.teamId), { action: "nope", uid: "k1" })),
    ).toMatchObject({ status: 400, body: { code: "invalid_request" } });

    const moved = await json(
      await members("admin", String(a.teamId), { action: "move", uid: "k1", toTeamId: b.teamId }),
    );
    expect(moved).toMatchObject({ status: 200, body: { ok: true, deleted: true } });
    expect(store.dump()[paths.team(String(a.teamId))]).toBeUndefined();
    expect(store.dump()[paths.team(String(b.teamId))]).toMatchObject({ memberIds: ["k2", "k1"] });

    const removed = await json(
      await members("admin", String(b.teamId), { action: "remove", uid: "k2" }),
    );
    expect(removed).toMatchObject({ status: 200, body: { ok: true, deleted: false } });
    expect(
      await json(await members("admin", String(b.teamId), { action: "remove", uid: "k2" })),
    ).toMatchObject({ status: 404, body: { code: "not_found" } });
  });
});
