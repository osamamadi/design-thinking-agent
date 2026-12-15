// Once a workshop is closed, a student can no longer leave their room or change its password
// (POST /api/team "leave" / "set_password" -> 409 workshop_closed), with the same check as chat:
// the team's `workshopClosed` copy OR the workshop doc, inside the transaction. The admin room
// actions (remove / move a member, reset the password) keep working so the admin can tidy up
// before reopening. REAL route handlers, Firebase Admin mocked (token -> uid, memory store).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryStore, type MemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { createWorkshopRepository } from "@/lib/data/workshops";
import { he } from "@/i18n/he";
import { leaveErrorText, passwordSaveText } from "@/components/team/team-errors";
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

const teamRoute = await import("@/app/api/team/route");
const joinRoute = await import("@/app/api/workshop/join/join-handler");
const membersRoute = await import("@/app/api/admin/teams/[id]/members/route");
const passwordRoute = await import("@/app/api/admin/teams/[id]/password/route");

const PW = "Lions-42";

function req(path: string, token: string, body: object) {
  return new Request(`http://test${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
const json = async (response: Response) => ({
  status: response.status,
  body: (await response.json()) as Record<string, unknown>,
});
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const team = (token: string, body: object) => teamRoute.POST(req("/api/team", token, body));
const leave = (token: string) => team(token, { action: "leave" });
const setPassword = (token: string) => team(token, { action: "set_password", password: "New-pass-7" });
const CLOSED = { status: 409, body: { ok: false, code: "workshop_closed" } };

let store: MemoryStore;
let workshop: Workshop;
let lions: string;
let tigers: string;

beforeEach(async () => {
  vi.stubEnv("ADMIN_EMAILS", "boss@example.com");
  vi.spyOn(console, "error").mockImplementation(() => {});
  store = createMemoryStore();
  mocks.store = store;
  mocks.tokens.set("admin", { uid: "boss", email: "boss@example.com", email_verified: true, name: "Boss" });
  for (const n of [1, 2, 3]) {
    mocks.tokens.set(`kid${n}`, { uid: `k${n}`, email: `k${n}@example.com`, email_verified: true, name: `Kid${n}` });
  }
  workshop = await createWorkshopRepository(store).create({ name: "Spring", createdBy: "boss", now: 1 });
  for (const token of ["kid1", "kid2", "kid3"]) {
    await joinRoute.POST(req("/api/workshop/join", token, { joinCode: workshop.joinCode }));
  }
  lions = String((await json(await team("kid1", { action: "create", name: "Lions", password: PW }))).body.teamId);
  await team("kid2", { action: "join", teamId: lions, password: PW });
  tigers = String((await json(await team("kid3", { action: "create", name: "Tigers", password: PW }))).body.teamId);
});

const close = () => createWorkshopRepository(store).setStatus(workshop.id, "closed");

describe("/api/team after the workshop was closed", () => {
  it("leave and set_password are refused with 409 workshop_closed and change nothing", async () => {
    await close();
    const before = store.dump();
    expect(await json(await leave("kid2"))).toEqual(CLOSED);
    expect(await json(await setPassword("kid1"))).toEqual(CLOSED);
    expect(store.dump()).toEqual(before);
  });

  it("also when ONLY the workshop doc says closed (no workshopClosed copy on the team)", async () => {
    await store.set(paths.workshop(workshop.id), { status: "closed" }, { merge: true });
    expect(store.dump()[paths.team(lions)]?.workshopClosed).not.toBe(true);
    const before = store.dump();
    expect(await json(await leave("kid2"))).toEqual(CLOSED);
    expect(await json(await setPassword("kid1"))).toEqual(CLOSED);
    expect(store.dump()).toEqual(before);
  });

  it("checks inside the transaction: a close that lands in flight is refused", async () => {
    for (const action of [() => leave("kid2"), () => setPassword("kid1")]) {
      await createWorkshopRepository(store).setStatus(workshop.id, "open");
      const transaction = store.transaction.bind(store);
      const spy = vi.spyOn(store, "transaction").mockImplementationOnce(async (fn) => {
        await store.set(paths.workshop(workshop.id), { status: "closed" }, { merge: true });
        return transaction(fn);
      });
      expect(await json(await action())).toEqual(CLOSED);
      spy.mockRestore();
    }
    expect((store.dump()[paths.team(lions)]?.memberIds as string[]).sort()).toEqual(["k1", "k2"]);
  });

  it("leave and set_password work again after reopening", async () => {
    await close();
    await createWorkshopRepository(store).setStatus(workshop.id, "open");
    expect((await json(await setPassword("kid1"))).status).toBe(200);
    expect((await json(await leave("kid2"))).status).toBe(200);
  });

  it("the admin can still remove, move and reset passwords in a closed workshop", async () => {
    await close();
    const members = (teamId: string, body: object) =>
      membersRoute.POST(req(`/api/admin/teams/${teamId}/members`, "admin", body), params(teamId));
    expect(await json(await members(lions, { action: "move", uid: "k2", toTeamId: tigers }))).toMatchObject({
      status: 200,
      body: { ok: true },
    });
    expect(await json(await members(tigers, { action: "remove", uid: "k2" }))).toMatchObject({
      status: 200,
      body: { ok: true },
    });
    const reset = await passwordRoute.POST(
      req(`/api/admin/teams/${lions}/password`, "admin", { password: "admin-set" }),
      params(lions),
    );
    expect((await json(reset)).status).toBe(200);
  });

  it("the client shows its own line for a closed workshop", () => {
    const closed = { ok: false as const, code: "workshop_closed" as const };
    expect(leaveErrorText(closed)).toBe(he.team.closedNoChange);
    expect(passwordSaveText(closed)).toBe(he.team.closedNoChange);
    expect(leaveErrorText({ ok: false, code: "not_in_team" })).toBeNull();
    expect(leaveErrorText({ ok: false, code: "unknown" })).toBe(he.team.leaveError);
  });
});
