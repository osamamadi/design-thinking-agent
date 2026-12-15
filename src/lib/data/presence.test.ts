// POST /api/presence through the REAL route handler (Firebase Admin mocked: token -> decoded
// token, admin store -> memory store).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryStore, type MemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { memberSeenPath, PRESENCE_WORKSHOP_ID, SEEN_WRITE_GAP_MS } from "./presence";
import { newTeamDoc } from "./teams";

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

const route = await import("@/app/api/presence/route");

const T0 = 1_800_000_000_000;
const member = (uid: string) => ({ uid, name: uid, photoURL: null });
let store: MemoryStore;

const post = async (token: string) => {
  const response = await route.POST(
    new Request("http://test/api/presence", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: "{}",
    }),
  );
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
};

const event = (id: string, type: string, at: number, data: Record<string, unknown>) => ({
  [paths.event({ projectId: "p1" }, id)]: { type, at, authorUid: "u2", data },
});

beforeEach(() => {
  vi.stubEnv("ADMIN_EMAILS", "boss@example.com");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  store = createMemoryStore({
    [paths.team("t1")]: newTeamDoc(
      { workshopId: PRESENCE_WORKSHOP_ID, name: "T", member: member("u1"), now: 1 },
      "p1",
    ),
    // A leftover room in an old test workshop is never picked.
    [paths.team("old")]: newTeamDoc(
      { workshopId: "old-test", name: "Old", member: member("u3"), now: 1 },
      "p-old",
    ),
  });
  mocks.store = store;
  mocks.tokens.set("student", { uid: "u1", email: "u1@x.com", email_verified: true, name: "U1" });
  mocks.tokens.set("outsider", { uid: "u3", email: "u3@x.com", email_verified: true, name: "U3" });
  mocks.tokens.set("admin", {
    uid: "boss",
    email: "boss@example.com",
    email_verified: true,
    name: "Boss",
  });
  return () => vi.useRealTimers();
});

describe("POST /api/presence", () => {
  it("first visit: previousSeenAt null, nothing since, lastSeenAt written", async () => {
    expect(await post("student")).toEqual({
      status: 200,
      body: { ok: true, previousSeenAt: null, since: [] },
    });
    expect(store.dump()[memberSeenPath("t1", "u1")]).toMatchObject({ lastSeenAt: T0 });
  });

  it("returns the previous visit and writes now at most once a minute", async () => {
    await post("student");
    vi.setSystemTime(T0 + 30_000);
    expect((await post("student")).body).toMatchObject({ previousSeenAt: T0 });
    expect(store.dump()[memberSeenPath("t1", "u1")]).toMatchObject({ lastSeenAt: T0 });
    vi.setSystemTime(T0 + SEEN_WRITE_GAP_MS + 1);
    expect((await post("student")).body).toMatchObject({ previousSeenAt: T0 });
    expect(store.dump()[memberSeenPath("t1", "u1")]).toMatchObject({
      lastSeenAt: T0 + SEEN_WRITE_GAP_MS + 1,
    });
  });

  it("lists what changed since the previous visit, newest first, at most 3, counts only", async () => {
    await post("student");
    for (const [path, data] of Object.entries({
      ...event("old", "artifact_saved", T0 - 5, { type: "persona", version: 1 }),
      ...event("a1", "artifact_saved", T0 + 10, { type: "ideas", version: 1 }),
      ...event("a2", "artifact_saved", T0 + 20, { type: "ideas", version: 2 }),
      ...event("s1", "stage_transition", T0 + 30, { from: "define", to: "ideate-divergent" }),
      ...event("m1", "message_sent", T0 + 40, { stage: "define", length: 10 }),
      ...event("a3", "artifact_saved", T0 + 50, { type: "problem", version: 1 }),
      ...event("a4", "artifact_saved", T0 + 5, { type: "values", version: 1 }),
    })) {
      await store.set(path, data);
    }
    vi.setSystemTime(T0 + 3 * SEEN_WRITE_GAP_MS);
    expect((await post("student")).body).toEqual({
      ok: true,
      previousSeenAt: T0,
      since: [
        { kind: "artifact", type: "problem", count: 1 },
        { kind: "stage", stage: "ideate-divergent" },
        { kind: "artifact", type: "ideas", count: 2 },
      ],
    });
  });

  it("refuses a student with no team in the default workshop, an admin, and no token", async () => {
    expect(await post("outsider")).toEqual({ status: 404, body: { ok: false, code: "no_team" } });
    expect(await post("admin")).toEqual({ status: 403, body: { ok: false, code: "forbidden" } });
    expect(await post("nobody")).toEqual({
      status: 401,
      body: { ok: false, code: "unauthorized" },
    });
    expect(store.dump()[memberSeenPath("old", "u3")]).toBeUndefined();
  });
});
