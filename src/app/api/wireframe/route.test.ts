// POST /api/wireframe through the REAL route handler: Firebase Admin is mocked (token -> decoded
// token, admin store -> memory store), so authentication, body checks and the status codes run
// exactly as in production.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SAVED_PLAN, savedWireframes } from "@/lib/agent/prototype-fixtures";
import { createMemoryStore, type MemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { newProjectDoc } from "@/lib/data/projects";
import { postWireframe } from "@/lib/wireframe/client";

const mocks = vi.hoisted(() => ({ store: null as unknown }));
vi.mock("@/lib/firebase/admin", () => ({
  getAdminDb: () => ({}),
  getAdminAuth: () => ({
    verifyIdToken: async (token: string) => {
      if (token !== "good") throw new Error("bad token");
      return { uid: "u1", email: "dana@example.com", email_verified: true, name: "Dana Levi" };
    },
  }),
}));
vi.mock("@/lib/data/admin-store", () => ({ createAdminStore: () => mocks.store }));

const route = await import("./route");
const spec = savedWireframes(1).items[0].spec;
const edited = {
  ...spec,
  components: [{ ...spec.components[0], text: "הזמנת חדר שקט" }, spec.components[1]],
};

let store: MemoryStore;
beforeEach(() => {
  store = createMemoryStore({
    [paths.project({ projectId: "p1" })]: {
      ...newProjectDoc({ teamId: "t1", workshopId: "ws1", memberIds: ["u1"], title: "T", now: 1 }),
      stage: "prototype",
      artifacts: { prototypePlan: SAVED_PLAN, wireframes: savedWireframes(1) },
    },
    [paths.team("t1")]: { workshopId: "ws1", name: "T" },
    [paths.workshop("ws1")]: { name: "W", status: "open" },
  });
  mocks.store = store;
});

const post = (body: unknown, token = "good") =>
  route.POST(
    new Request("http://test/api/wireframe", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

/** The client call, routed to the handler instead of the network. */
const viaClient = (body: Parameters<typeof postWireframe>[0], token: string | null = "good") =>
  postWireframe(
    body,
    async () => token,
    (_url, init) => route.POST(new Request("http://test/api/wireframe", init as RequestInit)),
  );

describe("POST /api/wireframe", () => {
  it("saves a team version (200, never cached) and the client reads it back", async () => {
    const response = await post({ projectId: "p1", baseWireframeId: "w1", spec: edited });
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toMatchObject({
      ok: true,
      wireframe: { id: "w2", author: "team" },
    });
    const again = await viaClient({ projectId: "p1", baseWireframeId: "w1", spec: edited });
    expect(again).toMatchObject({ ok: false, code: "conflict", latest: { id: "w2" } });
  });

  it("status codes: 401 bad token, 400 bad body / spec, 409 conflict and closed workshop", async () => {
    expect(
      (await post({ projectId: "p1", baseWireframeId: "w1", spec: edited }, "bad")).status,
    ).toBe(401);
    expect((await post("{not json")).status).toBe(400);
    expect((await post({ projectId: "../x", baseWireframeId: "w1", spec: edited })).status).toBe(
      400,
    );
    expect((await post({ projectId: "p1", baseWireframeId: "x1", spec: edited })).status).toBe(400);
    const bad = await post({ projectId: "p1", baseWireframeId: "w1", spec: { components: [] } });
    expect([bad.status, (await bad.json()).code]).toEqual([400, "invalid_spec"]);
    mocks.store = createMemoryStore({
      ...store.dump(),
      [paths.team("t1")]: { workshopId: "ws1", name: "T", workshopClosed: true },
    });
    const closed = await post({ projectId: "p1", baseWireframeId: "w1", spec: edited });
    expect([closed.status, (await closed.json()).code]).toEqual([409, "workshop_closed"]);
  });

  it("the client never throws: no token, network failure", async () => {
    expect(await viaClient({ projectId: "p1", baseWireframeId: "w1", spec: edited }, null)).toEqual(
      {
        ok: false,
        code: "unauthorized",
      },
    );
    const offline = await postWireframe(
      { projectId: "p1", baseWireframeId: "w1", spec: edited },
      async () => "good",
      async () => {
        throw new TypeError("offline");
      },
    );
    expect(offline).toEqual({ ok: false, code: "unknown" });
  });
});
