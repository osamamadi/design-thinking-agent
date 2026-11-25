// "View as" through the REAL route handlers: Firebase Admin is mocked (token -> decoded token,
// admin store -> memory store), so authenticateRequest, handleAdminRoute / handleFlowRoute and
// the routes run exactly as in production.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

const sessionRoute = await import("@/app/api/session/route");
const workshopsRoute = await import("@/app/api/admin/workshops/route");
const workshopRoute = await import("@/app/api/admin/workshops/[id]/route");
const exportRoute = await import("@/app/api/admin/workshops/[id]/export/route");
const teamsRoute = await import("@/app/api/admin/teams/[id]/route");
const joinRoute = await import("@/app/api/workshop/join/route");
const teamRoute = await import("@/app/api/team/route");
const consentRoute = await import("@/app/api/consent/route");

const ADMIN = "admin-token";
const STAFF = "staff-token";
const STUDENT = "student-token";

function req(path: string, token: string, view?: string, body?: object, method = "POST") {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (view !== undefined) headers["x-view-as"] = view;
  if (body) headers["Content-Type"] = "application/json";
  return new Request(`http://test${path}`, {
    method: body ? method : "GET",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const json = async (response: Response) => ({
  status: response.status,
  body: (await response.json()) as Record<string, unknown>,
});

let store: MemoryStore;
let workshop: Workshop;

beforeEach(async () => {
  vi.stubEnv("ADMIN_EMAILS", "boss@example.com");
  vi.stubEnv("STAFF_EMAILS", "ta@example.com");
  vi.spyOn(console, "error").mockImplementation(() => {});
  store = createMemoryStore();
  mocks.store = store;
  mocks.tokens.set(ADMIN, {
    uid: "boss",
    email: "boss@example.com",
    email_verified: true,
    name: "Boss",
  });
  mocks.tokens.set(STAFF, { uid: "ta", email: "ta@example.com", email_verified: true, name: "Ta" });
  mocks.tokens.set(STUDENT, {
    uid: "kid",
    email: "kid@example.com",
    email_verified: true,
    name: "Kid",
  });
  workshop = await createWorkshopRepository(store).create({ name: "W", createdBy: "boss", now: 1 });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/session", () => {
  it("returns the effective role and the real role", async () => {
    const cases: [string, string | undefined, string, string][] = [
      [ADMIN, undefined, "admin", "admin"],
      [ADMIN, "staff", "staff", "admin"],
      [ADMIN, "Student", "student", "admin"],
      [ADMIN, "nonsense", "admin", "admin"],
      [STAFF, "admin", "staff", "staff"],
      [STAFF, "student", "staff", "staff"],
      [STUDENT, "admin", "student", "student"],
    ];
    for (const [token, view, role, realRole] of cases) {
      const res = await json(await sessionRoute.POST(req("/api/session", token, view, {})));
      expect(res).toEqual({ status: 200, body: { ok: true, role, realRole } });
    }
    expect(store.dump()[paths.user("boss")]?.role).toBe("admin");
  });
});

describe("admin routes", () => {
  it("staff view: reads work, manage routes are 404", async () => {
    const list = await json(await workshopsRoute.GET(req("/x", ADMIN, "staff")));
    expect(list.status).toBe(200);
    expect(
      await json(await workshopRoute.GET(req("/x", ADMIN, "staff"), params(workshop.id))),
    ).toMatchObject({ status: 200 });

    const create = await workshopsRoute.POST(req("/x", ADMIN, "staff", { name: "New" }));
    expect(await json(create)).toEqual({ status: 404, body: { ok: false, code: "not_found" } });
    const close = await workshopRoute.PATCH(
      req("/x", ADMIN, "staff", { status: "closed" }, "PATCH"),
      params(workshop.id),
    );
    expect(close.status).toBe(404);
    const csv = await exportRoute.GET(
      req(`/api/admin/workshops/${workshop.id}/export?file=messages`, ADMIN, "staff"),
      params(workshop.id),
    );
    expect(await json(csv)).toEqual({ status: 404, body: { ok: false, code: "not_found" } });
    expect((await createWorkshopRepository(store).get(workshop.id))?.status).toBe("open");
  });

  it("student view: every admin route is 404", async () => {
    const responses = [
      await workshopsRoute.GET(req("/x", ADMIN, "student")),
      await workshopsRoute.POST(req("/x", ADMIN, "student", { name: "New" })),
      await workshopRoute.GET(req("/x", ADMIN, "student"), params(workshop.id)),
      await workshopRoute.PATCH(
        req("/x", ADMIN, "student", { status: "closed" }, "PATCH"),
        params(workshop.id),
      ),
      await teamsRoute.GET(req("/x", ADMIN, "student"), params("t1")),
      await exportRoute.GET(
        req(`/api/admin/workshops/${workshop.id}/export?file=events`, ADMIN, "student"),
        params(workshop.id),
      ),
    ];
    for (const response of responses) expect(response.status).toBe(404);
  });

  it("no view: the admin can still create and export; staff/students cannot raise", async () => {
    expect((await workshopsRoute.POST(req("/x", ADMIN, undefined, { name: "N" }))).status).toBe(
      200,
    );
    const csv = await exportRoute.GET(
      req(`/api/admin/workshops/${workshop.id}/export?file=participants`, ADMIN),
      params(workshop.id),
    );
    expect(csv.status).toBe(200);
    expect((await workshopsRoute.POST(req("/x", STAFF, "admin", { name: "N" }))).status).toBe(404);
    expect((await workshopsRoute.GET(req("/x", STUDENT, "admin"))).status).toBe(404);
  });
});

describe("student flow in student view", () => {
  it("the admin joins, creates a team and consents like a student; his stored role stays admin", async () => {
    const forbidden = await json(
      await joinRoute.POST(req("/x", ADMIN, undefined, { joinCode: workshop.joinCode })),
    );
    expect(forbidden.body).toEqual({ ok: false, code: "forbidden" });

    const joined = await json(
      await joinRoute.POST(req("/x", ADMIN, "student", { joinCode: workshop.joinCode })),
    );
    expect(joined).toMatchObject({ status: 200, body: { ok: true } });
    const team = await json(
      await teamRoute.POST(req("/x", ADMIN, "student", { action: "create", name: "Mine" })),
    );
    expect(team).toMatchObject({ status: 200, body: { ok: true } });
    expect((await consentRoute.POST(req("/x", ADMIN, "student", { agreed: true }))).status).toBe(
      200,
    );

    const user = store.dump()[paths.user("boss")];
    expect(user).toMatchObject({ role: "admin", activeWorkshop: { id: workshop.id } });
  });
});
