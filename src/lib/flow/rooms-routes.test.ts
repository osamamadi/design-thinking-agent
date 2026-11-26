// The REAL rooms route handlers (GET /api/rooms, POST /api/team, POST /api/workshop/join,
// POST /api/admin/teams/[id]/members) with Firebase Admin mocked: token -> decoded token,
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
const joinRoute = await import("@/app/api/workshop/join/route");
const membersRoute = await import("@/app/api/admin/teams/[id]/members/route");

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
  it("join workshop -> create room -> list -> join with code -> leave", async () => {
    expect((await json(await enter("kid1"))).status).toBe(200);
    expect((await json(await enter("kid2"))).status).toBe(200);
    expect(await json(await enter("kid3", "12ab"))).toMatchObject({
      status: 400,
      body: { code: "invalid_request" },
    });

    const created = await json(await team("kid1", { action: "create", name: "Lions" }));
    expect(created).toMatchObject({ status: 200, body: { ok: true } });
    const { teamId, teamCode } = created.body as { teamId: string; teamCode: string };
    expect(teamCode).toMatch(/^[0-9]{4}$/);

    const list = await json(await roomsRoute.GET(req("/api/rooms", "kid2")));
    expect(list).toMatchObject({
      status: 200,
      cache: "no-store",
      body: { ok: true, rooms: [{ id: teamId, name: "Lions", firstNames: ["Kid1"] }] },
    });

    const wrong = teamCode === "9999" ? "1111" : "9999";
    expect(
      await json(await team("kid2", { action: "join", teamId, teamCode: wrong })),
    ).toMatchObject({ status: 403, body: { ok: false, code: "wrong_code" } });
    expect(await json(await team("kid2", { action: "join", teamId, teamCode }))).toMatchObject({
      status: 200,
      body: { ok: true, teamId, teamCode },
    });
    expect(await json(await team("kid2", { action: "leave" }))).toMatchObject({
      status: 200,
      body: { ok: true, teamId, deleted: false },
    });
    expect(await json(await roomsRoute.GET(req("/api/rooms", "kid3")))).toMatchObject({
      status: 409,
      body: { code: "no_workshop" },
    });
    expect((await json(await roomsRoute.GET(req("/api/rooms", "admin")))).status).toBe(403);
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
    const a = (await json(await team("kid1", { action: "create", name: "A" }))).body;
    const b = (await json(await team("kid2", { action: "create", name: "B" }))).body;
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
