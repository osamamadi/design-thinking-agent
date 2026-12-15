// /api/brief through the REAL route handlers (Firebase Admin mocked: token -> uid, admin store ->
// memory store) and the client functions that call it.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryStore, type MemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { newProjectDoc } from "@/lib/data/projects";
import { BRIEF_MAX_BODY_BYTES } from "./content";
import { fetchBrief, postBrief, type FetchLike } from "./client";
import { emptyContent, QUALIFYING, saveInput } from "./test-fixtures";

const mocks = vi.hoisted(() => ({ store: null as unknown }));
vi.mock("@/lib/firebase/admin", () => ({
  getAdminDb: () => ({}),
  getAdminAuth: () => ({
    verifyIdToken: async (token: string) => {
      if (!token.startsWith("tok-")) throw new Error("bad token");
      const uid = token.slice(4);
      return { uid, email: `${uid}@school.example`, email_verified: true, name: uid };
    },
  }),
}));
vi.mock("@/lib/data/admin-store", () => ({ createAdminStore: () => mocks.store }));

const route = await import("@/app/api/brief/brief-handlers");

let store: MemoryStore;
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  store = createMemoryStore({
    [paths.project({ projectId: "p1" })]: newProjectDoc({
      teamId: "t1",
      workshopId: "w1",
      memberIds: ["u1", "u2"],
      title: "T",
      now: 1,
    }),
  });
  mocks.store = store;
});

/** Sends client requests straight into the route handlers. */
const viaRoute: FetchLike = async (input, init) => {
  const request = new Request(`http://test${input}`, init);
  return request.method === "GET" ? route.GET(request) : route.POST(request);
};
const as = (uid: string) => async () => `tok-${uid}`;

describe("/api/brief", () => {
  it("a member saves and every member reads it (no model involved)", async () => {
    expect(await fetchBrief("p1", as("u2"), viaRoute)).toEqual({ ok: true, brief: null });
    const saved = await postBrief("p1", saveInput(QUALIFYING), as("u1"), viaRoute);
    expect(saved).toMatchObject({ ok: true, brief: { ...QUALIFYING, savedByName: "u1" } });
    expect(await fetchBrief("p1", as("u2"), viaRoute)).toMatchObject({
      ok: true,
      brief: QUALIFYING,
    });
  });

  it("conflict is 409 with the teammate's version; the refused text is not saved", async () => {
    const first = await postBrief("p1", saveInput(QUALIFYING), as("u1"), viaRoute);
    if (!first.ok) throw new Error("first");
    const response = await route.POST(
      new Request("http://test/api/brief", {
        method: "POST",
        headers: { Authorization: "Bearer tok-u2" },
        body: JSON.stringify({
          projectId: "p1",
          baseVersionId: null,
          content: emptyContent({ customer: "אחר" }),
          pasted: false,
          pastedLength: 0,
        }),
      }),
    );
    expect(response.status).toBe(409);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: false, code: "conflict", current: first.brief });
  });

  it("status codes: 401, 403, 404, 400 (shape, empty, too long, oversize body)", async () => {
    expect(await fetchBrief("p1", async () => null, viaRoute)).toEqual({
      ok: false,
      code: "unauthorized",
    });
    expect(await fetchBrief("p1", as("stranger"), viaRoute)).toEqual({
      ok: false,
      code: "forbidden",
    });
    expect(await postBrief("p1", saveInput(QUALIFYING), as("stranger"), viaRoute)).toEqual({
      ok: false,
      code: "forbidden",
    });
    expect(await fetchBrief("nope", as("u1"), viaRoute)).toEqual({ ok: false, code: "not_found" });
    expect(await fetchBrief("../x", as("u1"), viaRoute)).toEqual({
      ok: false,
      code: "invalid_request",
    });
    expect(await postBrief("p1", saveInput(emptyContent()), as("u1"), viaRoute)).toEqual({
      ok: false,
      code: "empty",
    });
    const huge = emptyContent({ customer: "א".repeat(4001) });
    expect(await postBrief("p1", saveInput(huge), as("u1"), viaRoute)).toEqual({
      ok: false,
      code: "too_long",
    });
    const send = (body: string) =>
      route.POST(
        new Request("http://test/api/brief", {
          method: "POST",
          headers: { Authorization: "Bearer tok-u1" },
          body,
        }),
      );
    expect((await send("{not json")).status).toBe(400);
    const extra = { ...saveInput(QUALIFYING), projectId: "p1", savedByName: "x" };
    expect((await send(JSON.stringify(extra))).status).toBe(400);
    const oversize = JSON.stringify({
      projectId: "p1",
      ...saveInput(emptyContent({ notes: "x".repeat(BRIEF_MAX_BODY_BYTES) })),
    });
    const response = await send(oversize);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ ok: false, code: "invalid_request" });
    expect(Object.keys(store.dump()).some((p) => p.startsWith("briefs/"))).toBe(false);
  });

  it("the client maps network failures and unreadable answers", async () => {
    const down: FetchLike = async () => {
      throw new TypeError("offline");
    };
    expect(await fetchBrief("p1", as("u1"), down)).toEqual({ ok: false, code: "network" });
    expect(await postBrief("p1", saveInput(QUALIFYING), as("u1"), down)).toEqual({
      ok: false,
      code: "network",
    });
    const html: FetchLike = async () => new Response("<html>", { status: 500 });
    expect(await fetchBrief("p1", as("u1"), html)).toEqual({ ok: false, code: "unknown" });
  });
});
