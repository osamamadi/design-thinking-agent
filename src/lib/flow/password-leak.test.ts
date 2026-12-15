// No password and no hash ever leaves roomSecrets (docs/rooms-contract.md v2 "Hashing"): runs the
// REAL route handlers (Firebase Admin mocked, memory store, real scrypt) through every room action
// and scans every response body (JSON and CSV), every other stored doc (teams, summaries, projects,
// events, users, throttles) and every server log line for the plaintexts, the hashes and "scrypt$".
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryStore, type MemoryStore } from "@/lib/data/memory-store";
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
const consentRoute = await import("@/app/api/consent/route");
const sessionRoute = await import("@/app/api/session/route");
const passwordRoute = await import("@/app/api/admin/teams/[id]/password/route");
const membersRoute = await import("@/app/api/admin/teams/[id]/members/route");
const teamDetailRoute = await import("@/app/api/admin/teams/[id]/route");
const workshopsRoute = await import("@/app/api/admin/workshops/route");
const workshopRoute = await import("@/app/api/admin/workshops/[id]/route");
const exportRoute = await import("@/app/api/admin/workshops/[id]/export/route");

const PASSWORDS = ["Lions-Secret-1", "Tigers-Secret-2", "Changed-Secret-3", "Admin-Secret-4"];

function req(path: string, token: string, body?: object) {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (body) headers["Content-Type"] = "application/json";
  return new Request(`http://test${path}`, {
    method: body ? "POST" : "GET",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}
const params = (id: string) => ({ params: Promise.resolve({ id }) });

let store: MemoryStore;
let workshop: Workshop;
let log: ReturnType<typeof vi.spyOn>;
const responses: string[] = [];

/** Records the body text of every response. */
async function call(response: Promise<Response>): Promise<Record<string, unknown>> {
  const text = await (await response).text();
  responses.push(text);
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return {};
  }
}

beforeEach(async () => {
  vi.stubEnv("ADMIN_EMAILS", "boss@example.com");
  log = vi.spyOn(console, "error").mockImplementation(() => {});
  responses.length = 0;
  store = createMemoryStore();
  mocks.store = store;
  mocks.tokens.set("admin", {
    uid: "boss",
    email: "boss@example.com",
    email_verified: true,
    name: "Boss",
  });
  for (const n of [1, 2, 3]) {
    const email = `k${n}@example.com`;
    mocks.tokens.set(`kid${n}`, { uid: `k${n}`, email, email_verified: true, name: `Kid${n} X` });
  }
  workshop = await createWorkshopRepository(store).create({
    name: "Spring",
    createdBy: "boss",
    now: 1,
  });
});

describe("password / hash leak scan", () => {
  it("no response, doc (outside roomSecrets) or log line contains a password or a hash", async () => {
    const team = (token: string, body: object) =>
      call(teamRoute.POST(req("/api/team", token, body)));
    for (const kid of ["kid1", "kid2", "kid3"]) {
      await call(sessionRoute.POST(req("/api/session", kid, {})));
      await call(consentRoute.POST(req("/api/consent", kid, { agreed: true })));
      await call(joinRoute.POST(req("/api/workshop/join", kid, { joinCode: workshop.joinCode })));
    }
    const [lionsPw, tigersPw, changedPw, adminPw] = PASSWORDS;
    const lions = await team("kid1", { action: "create", name: "Lions", password: lionsPw });
    const tigers = await team("kid3", { action: "create", name: "Tigers", password: tigersPw });
    const lionsId = String(lions.teamId);
    const tigersId = String(tigers.teamId);
    expect(lions.ok && tigers.ok).toBe(true);
    await team("kid2", { action: "join", teamId: lionsId, password: tigersPw }); // wrong
    await team("kid2", { action: "join", teamId: lionsId, password: lionsPw });
    await team("kid2", { action: "join", teamId: lionsId, password: lionsPw }); // idempotent
    await team("kid2", { action: "set_password", password: changedPw });
    await call(roomsRoute.GET(req("/api/rooms", "kid1")));
    const reset = passwordRoute.POST(
      req(`/api/admin/teams/${tigersId}/password`, "admin", { password: adminPw }),
      params(tigersId),
    );
    expect(await call(reset)).toEqual({ ok: true });
    await call(
      passwordRoute.POST(
        req(`/api/admin/teams/${tigersId}/password`, "kid1", { password: adminPw }),
        params(tigersId),
      ),
    );
    await call(workshopsRoute.GET(req("/api/admin/workshops", "admin")));
    await call(
      workshopRoute.GET(req(`/api/admin/workshops/${workshop.id}`, "admin"), params(workshop.id)),
    );
    await call(teamDetailRoute.GET(req(`/api/admin/teams/${lionsId}`, "admin"), params(lionsId)));
    for (const file of ["messages", "events", "participants"]) {
      const path = `/api/admin/workshops/${workshop.id}/export?file=${file}`;
      await call(exportRoute.GET(req(path, "admin"), params(workshop.id)));
    }
    await call(
      membersRoute.POST(
        req(`/api/admin/teams/${tigersId}/members`, "admin", { action: "remove", uid: "k3" }),
        params(tigersId),
      ),
    );
    await team("kid2", { action: "leave" });

    const db = store.dump();
    const secrets = Object.entries(db).filter(([p]) => p.startsWith("roomSecrets/"));
    expect(secrets.map(([p]) => p)).toEqual([`roomSecrets/${lionsId}`]); // tigers auto-deleted
    const hashes = secrets.map(([, d]) => String(d.passwordHash));
    expect(hashes[0]).toMatch(/^scrypt\$16384\$/);
    const salt = hashes[0].split("$")[4];
    const others = Object.entries(db)
      .filter(([p]) => !p.startsWith("roomSecrets/"))
      .map(([p, d]) => `${p} ${JSON.stringify(d)}`);
    const logs = log.mock.calls.map((c: unknown[]) =>
      c.map((v) => JSON.stringify(v) ?? String(v)).join(" "),
    );
    expect(responses.length).toBeGreaterThan(20);
    for (const [where, texts] of [
      ["response", responses],
      ["doc", others],
      ["log", logs],
    ] as const) {
      for (const text of texts) {
        for (const needle of [...PASSWORDS, ...hashes, salt, "scrypt$", "passwordHash"]) {
          expect(text.includes(needle), `${where} contains ${needle}: ${text.slice(0, 80)}`).toBe(
            false,
          );
        }
      }
    }
  });
});
