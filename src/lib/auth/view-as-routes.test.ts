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
const joinRoute = await import("@/app/api/workshop/join/join-handler");
const teamRoute = await import("@/app/api/team/route");
const consentRoute = await import("@/app/api/consent/route");

const ADMIN = "admin-token";
/** An email that used to be in STAFF_EMAILS (role removed on 2026-11-25): now a student. */
const FORMER_STAFF = "former-staff-token";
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
  mocks.tokens.set(FORMER_STAFF, {
    uid: "ta",
    email: "ta@example.com",
    email_verified: true,
    name: "Ta",
  });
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
      [ADMIN, "staff", "admin", "admin"],
      [ADMIN, "Student", "student", "admin"],
      [ADMIN, "nonsense", "admin", "admin"],
      [FORMER_STAFF, undefined, "student", "student"],
      [FORMER_STAFF, "staff", "student", "student"],
      [FORMER_STAFF, "admin", "student", "student"],
      [STUDENT, "admin", "student", "student"],
    ];
    for (const [token, view, role, realRole] of cases) {
      const res = await json(await sessionRoute.POST(req("/api/session", token, view, {})));
      expect(res).toEqual({ status: 200, body: { ok: true, role, realRole } });
    }
    expect(store.dump()[paths.user("boss")]?.role).toBe("admin");
    expect(store.dump()[paths.user("ta")]?.role).toBe("student");
  });

  it("rewrites a stale stored 'staff' role to student", async () => {
    await store.set(paths.user("ta"), { role: "staff", onboardingCompleted: true });
    const res = await json(await sessionRoute.POST(req("/api/session", FORMER_STAFF, "staff", {})));
    expect(res.body).toEqual({ ok: true, role: "student", realRole: "student" });
    expect(store.dump()[paths.user("ta")]).toMatchObject({
      role: "student",
      onboardingCompleted: true,
    });
  });
});

describe("admin routes", () => {
  it("x-view-as: staff is ignored: the admin keeps full access (list, create, close, export)", async () => {
    expect((await workshopsRoute.GET(req("/x", ADMIN, "staff"))).status).toBe(200);
    expect(
      await json(await workshopRoute.GET(req("/x", ADMIN, "staff"), params(workshop.id))),
    ).toMatchObject({ status: 200 });
    const create = await workshopsRoute.POST(req("/x", ADMIN, "staff", { name: "New" }));
    expect(create.status).toBe(200);
    const close = await workshopRoute.PATCH(
      req("/x", ADMIN, "staff", { status: "closed" }, "PATCH"),
      params(workshop.id),
    );
    expect(close.status).toBe(200);
    const csv = await exportRoute.GET(
      req(`/api/admin/workshops/${workshop.id}/export?file=messages`, ADMIN, "staff"),
      params(workshop.id),
    );
    expect(csv.status).toBe(200);
    expect((await createWorkshopRepository(store).get(workshop.id))?.status).toBe("closed");
  });

  it("students (incl. a former staff email) get 404 on every admin route", async () => {
    for (const token of [STUDENT, FORMER_STAFF]) {
      for (const view of [undefined, "admin", "staff"]) {
        const responses = [
          await workshopsRoute.GET(req("/x", token, view)),
          await workshopsRoute.POST(req("/x", token, view, { name: "New" })),
          await workshopRoute.GET(req("/x", token, view), params(workshop.id)),
          await workshopRoute.PATCH(
            req("/x", token, view, { status: "closed" }, "PATCH"),
            params(workshop.id),
          ),
          await teamsRoute.GET(req("/x", token, view), params("t1")),
          await exportRoute.GET(
            req(`/api/admin/workshops/${workshop.id}/export?file=events`, token, view),
            params(workshop.id),
          ),
        ];
        for (const response of responses) {
          expect(await json(response)).toEqual({
            status: 404,
            body: { ok: false, code: "not_found" },
          });
        }
      }
    }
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

  it("no view: the admin can create and export; nobody else can raise", async () => {
    expect((await workshopsRoute.POST(req("/x", ADMIN, undefined, { name: "N" }))).status).toBe(
      200,
    );
    const csv = await exportRoute.GET(
      req(`/api/admin/workshops/${workshop.id}/export?file=participants`, ADMIN),
      params(workshop.id),
    );
    expect(csv.status).toBe(200);
    expect(
      (await workshopsRoute.POST(req("/x", FORMER_STAFF, "admin", { name: "N" }))).status,
    ).toBe(404);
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
      await teamRoute.POST(
        req("/x", ADMIN, "student", { action: "create", name: "Mine", password: "mine-1234" }),
      ),
    );
    expect(team).toMatchObject({ status: 200, body: { ok: true } });
    expect((await consentRoute.POST(req("/x", ADMIN, "student", { agreed: true }))).status).toBe(
      200,
    );

    const user = store.dump()[paths.user("boss")];
    expect(user).toMatchObject({ role: "admin", activeWorkshop: { id: workshop.id } });
  });
});
