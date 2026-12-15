// The one default workshop (docs/simplify-contract.md, Track A): created by the server when
// missing, every student is pointed at it on sign-in, their team is always the one in it, and the
// join-by-code and brief routes are unhooked. Coming back (sign in again, another browser) needs
// no code: it is the same flow step from the same saved data, also after close + reopen.
// REAL route handlers, Firebase Admin mocked (token -> uid, memory store).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { he } from "@/i18n/he";
import { toTeam } from "@/lib/data/convert-team";
import { createMemoryStore, type MemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { createTeamRepository } from "@/lib/data/teams";
import { createWorkshopRepository, ensureDefaultWorkshop } from "@/lib/data/workshops";
import { fakeScrypt } from "@/lib/data/room-fixture";
import type { Team } from "@/lib/types";
import { DEFAULT_WORKSHOP_ID, teamInDefaultWorkshop } from "./default-workshop";
import { flowStep } from "./step";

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

const sessionRoute = await import("@/app/api/session/route");
const teamRoute = await import("@/app/api/team/route");
const roomsRoute = await import("@/app/api/rooms/route");
const joinRoute = await import("@/app/api/workshop/join/route");
const briefRoute = await import("@/app/api/brief/route");
const adminWorkshopRoute = await import("@/app/api/admin/workshops/[id]/route");

const PW = "Lions-42";
const DEFAULT_PATH = paths.workshop(DEFAULT_WORKSHOP_ID);

function req(path: string, token: string, body?: object) {
  return new Request(`http://test${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
}
const json = async (response: Response) => ({
  status: response.status,
  body: (await response.json()) as Record<string, unknown>,
});
const session = (token: string) => sessionRoute.POST(req("/api/session", token, {}));
const team = (token: string, body: object) => teamRoute.POST(req("/api/team", token, body));
const params = (id: string) => ({ params: Promise.resolve({ id }) });

let store: MemoryStore;

beforeEach(() => {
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
  for (const n of [1, 2]) {
    mocks.tokens.set(`kid${n}`, {
      uid: `k${n}`,
      email: `k${n}@example.com`,
      email_verified: true,
      name: `Kid${n}`,
    });
  }
});

describe("ensureDefaultWorkshop", () => {
  it("creates workshops/default once: open, i18n name, no join code", async () => {
    const created = await ensureDefaultWorkshop(store, 5);
    expect(created).toMatchObject({
      id: DEFAULT_WORKSHOP_ID,
      name: he.admin.defaultWorkshopName,
      status: "open",
      joinCode: "",
    });
    const docs = Object.keys(store.dump());
    expect(docs).toEqual([DEFAULT_PATH]);
    expect(store.dump()[DEFAULT_PATH]).not.toHaveProperty("joinCode");
  });

  it("never overwrites an existing one (a closed default workshop stays closed)", async () => {
    await ensureDefaultWorkshop(store, 5);
    await createWorkshopRepository(store).setStatus(DEFAULT_WORKSHOP_ID, "closed");
    expect((await ensureDefaultWorkshop(store, 9)).status).toBe("closed");
    expect(store.dump()[DEFAULT_PATH]).toMatchObject({ status: "closed" });
  });

  it("two first calls at once both answer the same workshop", async () => {
    const [a, b] = await Promise.all([
      ensureDefaultWorkshop(store, 1),
      ensureDefaultWorkshop(store, 2),
    ]);
    expect(a.id).toBe(DEFAULT_WORKSHOP_ID);
    expect(b.id).toBe(DEFAULT_WORKSHOP_ID);
  });
});

describe("POST /api/session", () => {
  it("creates the default workshop and points a student at it", async () => {
    expect((await session("kid1")).status).toBe(200);
    expect(store.dump()[DEFAULT_PATH]).toMatchObject({ status: "open" });
    expect(store.dump()[paths.user("k1")]).toMatchObject({
      activeWorkshop: { id: DEFAULT_WORKSHOP_ID, name: he.admin.defaultWorkshopName },
    });
  });

  it("moves a student whose activeWorkshop points at an old test workshop", async () => {
    const old = await createWorkshopRepository(store).create({
      name: "Test",
      createdBy: "boss",
      now: 1,
    });
    await store.set(
      paths.user("k1"),
      { activeWorkshop: { id: old.id, name: "Test" } },
      { merge: true },
    );
    await session("kid1");
    expect(store.dump()[paths.user("k1")]).toMatchObject({
      activeWorkshop: { id: DEFAULT_WORKSHOP_ID },
    });
  });

  it("leaves a real admin untouched", async () => {
    expect((await json(await session("admin"))).body).toMatchObject({ role: "admin" });
    expect(store.dump()[paths.user("boss")]).not.toHaveProperty("activeWorkshop");
    expect(store.dump()[DEFAULT_PATH]).toBeUndefined();
  });
});

describe("a leftover room in an old test workshop is never picked", () => {
  it("rooms list, team actions and the client pick all use the default workshop", async () => {
    const old = await createWorkshopRepository(store).create({
      name: "Test",
      createdBy: "boss",
      now: 1,
    });
    const oldRoom = await createTeamRepository(store, { hasher: fakeScrypt }).create({
      workshopId: old.id,
      name: "Old room",
      password: PW,
      member: { uid: "k1", name: "Kid1", photoURL: null },
      now: 1,
    });
    if (!oldRoom.ok) throw new Error(oldRoom.code);
    await session("kid1");

    expect((await json(await roomsRoute.GET(req("/api/rooms", "kid1")))).body).toMatchObject({
      ok: true,
      rooms: [],
    });
    // Not in a room of the default workshop: leaving does not touch the old room.
    expect((await json(await team("kid1", { action: "leave" }))).body).toEqual({
      ok: false,
      code: "not_in_team",
    });
    expect(store.dump()[paths.team(oldRoom.team.id)]).toMatchObject({ memberIds: ["k1"] });

    const created = await json(
      await team("kid1", { action: "create", name: "Lions", password: PW }),
    );
    expect(created.status).toBe(200);
    const mine = Object.entries(store.dump())
      .filter(
        ([path, data]) => path.startsWith("teams/") && (data.memberIds as string[]).includes("k1"),
      )
      .map(([path, data]) => toTeam(path.slice("teams/".length), data));
    expect(mine).toHaveLength(2);
    expect(teamInDefaultWorkshop(mine)?.id).toBe(created.body.teamId);
    expect(teamInDefaultWorkshop(mine.filter((t) => t.workshopId === old.id))).toBeNull();
  });
});

describe("coming back (sign in again / another browser)", () => {
  const consented = { role: "student" as const, researchConsent: { agreed: true, at: 1 } };
  const myTeam = (uid: string): Team | null => {
    const teams = Object.entries(store.dump())
      .filter(
        ([path, data]) => path.startsWith("teams/") && (data.memberIds as string[]).includes(uid),
      )
      .map(([path, data]) => toTeam(path.slice("teams/".length), data));
    return teamInDefaultWorkshop(teams);
  };
  const stepFor = (uid: string) => {
    const t = myTeam(uid);
    return flowStep({
      user: consented,
      sessionChecked: true,
      teamStatus: "ready",
      hasTeam: t !== null,
      workshopClosed: t?.workshopClosed === true,
    });
  };

  it("team -> ready; closed -> end; reopened -> ready; no team -> team", async () => {
    await session("kid1");
    await team("kid1", { action: "create", name: "Lions", password: PW });
    await session("kid2");

    await session("kid1"); // signs in again: nothing changes
    expect(stepFor("k1")).toEqual({ status: "ready", step: "ready" });
    expect(stepFor("k2")).toEqual({ status: "ready", step: "team" });

    await createWorkshopRepository(store).setStatus(DEFAULT_WORKSHOP_ID, "closed");
    await session("kid1");
    expect(stepFor("k1")).toEqual({ status: "ready", step: "end" });

    await createWorkshopRepository(store).setStatus(DEFAULT_WORKSHOP_ID, "open");
    await session("kid1");
    expect(stepFor("k1")).toEqual({ status: "ready", step: "ready" });
  });
});

describe("unhooked routes and the admin view", () => {
  it("POST /api/workshop/join answers 404 not_found and writes nothing", async () => {
    const before = store.dump();
    expect(await json(await joinRoute.POST())).toEqual({
      status: 404,
      body: { ok: false, code: "not_found" },
    });
    expect(store.dump()).toEqual(before);
  });

  it("POST /api/brief answers 404 not_found", async () => {
    expect(await json(await briefRoute.POST())).toEqual({
      status: 404,
      body: { ok: false, code: "not_found" },
    });
  });

  it("the admin's GET of the default workshop creates it when missing; close/reopen works", async () => {
    const get = () =>
      adminWorkshopRoute.GET(
        req(`/api/admin/workshops/${DEFAULT_WORKSHOP_ID}`, "admin"),
        params(DEFAULT_WORKSHOP_ID),
      );
    expect(await json(await get())).toMatchObject({
      status: 200,
      body: { ok: true, workshop: { id: DEFAULT_WORKSHOP_ID, status: "open" } },
    });
    const patch = (status: string) =>
      adminWorkshopRoute.PATCH(
        new Request(`http://test/api/admin/workshops/${DEFAULT_WORKSHOP_ID}`, {
          method: "PATCH",
          headers: { Authorization: "Bearer admin", "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }),
        params(DEFAULT_WORKSHOP_ID),
      );
    expect((await patch("closed")).status).toBe(200);
    expect((await json(await get())).body).toMatchObject({ workshop: { status: "closed" } });
    expect((await patch("open")).status).toBe(200);
    expect((await json(await get())).body).toMatchObject({ workshop: { status: "open" } });
  });

  it("a student gets 404 from the admin workshop route", async () => {
    const res = await adminWorkshopRoute.GET(
      req(`/api/admin/workshops/${DEFAULT_WORKSHOP_ID}`, "kid1"),
      params(DEFAULT_WORKSHOP_ID),
    );
    expect(res.status).toBe(404);
  });
});
