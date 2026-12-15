// Closing a workshop (docs/must-list-contract.md A2): `workshopClosed` on every team, and chat,
// stage moves and brief saves refused with `workshop_closed` (409), through the REAL route handlers
// for /api/stage, /api/brief and the admin PATCH (Firebase Admin mocked: token -> uid, admin store
// -> memory store). Reading stays allowed.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createWorld, projectPath, type World } from "@/lib/admin/test-world";
import { dayKey } from "@/lib/chat/daily-limit";
import { DAILY_REPLY_LIMIT, type Team } from "@/lib/types";
import { beginTurn } from "./begin-turn";
import { toTeam } from "./convert-team";
import { paths } from "./paths";
import { runStageAction } from "./stage-actions";
import { newTeamDoc } from "./teams";
import { createWorkshopRepository, isWorkshopClosedForMember, TEAMS_PER_WRITE } from "./workshops";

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

const stageRoute = await import("@/app/api/stage/route");
const briefRoute = await import("@/app/api/brief/brief-handlers");
const workshopRoute = await import("@/app/api/admin/workshops/[id]/route");

const NOW = Date.UTC(2026, 11, 6, 10);

let w: World;
let lions: Team;
let tigers: Team;

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  w = await createWorld();
  await w.addStudent("u1", "Dana", 1);
  await w.addStudent("u2", "Omer", 2);
  lions = await w.team("Lions", "u1", 100);
  tigers = await w.team("Tigers", "u2", 110);
  mocks.store = w.store;
});

const teamDoc = (team: Team) => toTeam(team.id, w.store.dump()[paths.team(team.id)] ?? {});
const close = () => createWorkshopRepository(w.store).setStatus(w.workshop.id, "closed");

function post(url: string, uid: string, body: object): Request {
  return new Request(`http://test${url}`, {
    method: "POST",
    headers: { Authorization: `Bearer tok-${uid}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("closing a workshop", () => {
  it("new rooms start open; old team docs without the field read as open", () => {
    const doc = newTeamDoc(
      { workshopId: "w", name: "N", member: { uid: "u", name: "U", photoURL: null }, now: 1 },
      "p",
    );
    expect(doc.workshopClosed).toBe(false);
    expect(toTeam("t", { workshopId: "w" }).workshopClosed).toBe(false);
    expect(toTeam("t", { workshopClosed: "yes" }).workshopClosed).toBe(false);
    expect(teamDoc(lions).workshopClosed).toBe(false);
  });

  it("close sets workshopClosed on every team of the workshop; reopen clears it", async () => {
    const other = await createWorkshopRepository(w.store, { newId: () => "w-other" }).create({
      name: "Other",
      createdBy: "admin",
      now: 1,
    });
    await w.store.set(paths.team("t-other"), { workshopId: other.id, name: "X", memberIds: [] });

    expect(await close()).toBe(true);
    expect(teamDoc(lions).workshopClosed).toBe(true);
    expect(teamDoc(tigers).workshopClosed).toBe(true);
    expect((await createWorkshopRepository(w.store).get(w.workshop.id))?.status).toBe("closed");
    expect(w.store.dump()[paths.team("t-other")]?.workshopClosed).toBeUndefined();
    // Nothing else on the team doc changed.
    expect(teamDoc(lions)).toEqual({ ...lions, workshopClosed: true });

    expect(await createWorkshopRepository(w.store).setStatus(w.workshop.id, "open")).toBe(true);
    expect(teamDoc(lions).workshopClosed).toBe(false);
    expect(teamDoc(tigers).workshopClosed).toBe(false);
  });

  it("chunks the team writes under Firestore's 500-write limit, workshop status last", async () => {
    const count = TEAMS_PER_WRITE * 2 + 5;
    for (let i = 0; i < count; i++) {
      await w.store.set(paths.team(`bulk${i}`), { workshopId: w.workshop.id, memberIds: [] });
    }
    const writes: number[] = [];
    const statusAt: number[] = [];
    const transaction = w.store.transaction.bind(w.store);
    vi.spyOn(w.store, "transaction").mockImplementation((fn) =>
      transaction(async (tx) => {
        let n = 0;
        const result = await fn({
          ...tx,
          set: (path, data, options) => {
            n++;
            if (path === paths.workshop(w.workshop.id)) statusAt.push(writes.length);
            tx.set(path, data, options);
          },
        });
        writes.push(n);
        return result;
      }),
    );
    await close();
    expect(writes.every((n) => n < 500)).toBe(true);
    expect(writes.reduce((a, b) => a + b, 0)).toBe(count + 2 + 1); // + Lions, Tigers, the workshop
    expect(statusAt).toEqual([writes.length - 1]);
    expect(w.store.dump()[paths.team(`bulk${count - 1}`)]?.workshopClosed).toBe(true);
  });

  it("an unknown workshop is not found and writes nothing", async () => {
    const before = w.store.dump();
    expect(await createWorkshopRepository(w.store).setStatus("nope", "closed")).toBe(false);
    expect(w.store.dump()).toEqual(before);
  });

  it("the admin PATCH route closes every team", async () => {
    vi.stubEnv("ADMIN_EMAILS", "boss@school.example");
    const response = await workshopRoute.PATCH(
      new Request(`http://test/api/admin/workshops/${w.workshop.id}`, {
        method: "PATCH",
        headers: { Authorization: "Bearer tok-boss", "Content-Type": "application/json" },
        body: JSON.stringify({ status: "closed" }),
      }),
      { params: Promise.resolve({ id: w.workshop.id }) },
    );
    expect(response.status).toBe(200);
    expect(teamDoc(lions).workshopClosed).toBe(true);
    vi.unstubAllEnvs();
  });
});

describe("chat in a closed workshop", () => {
  const turn = (messageId: string) =>
    beginTurn(w.store, {
      ref: { projectId: lions.projectId },
      uid: "u1",
      authorName: "Dana",
      messageId,
      text: "שלום",
      pasted: false,
      pastedLength: 0,
      now: NOW,
    });

  it("is refused with workshop_closed, before the daily limit, and saves nothing", async () => {
    await w.store.set(
      paths.team(lions.id),
      { dailyReplies: { day: dayKey(NOW), count: DAILY_REPLY_LIMIT } },
      { merge: true },
    );
    expect(await turn("m1")).toEqual({ kind: "refused", code: "daily_limit" });
    await close();
    const before = w.store.dump();
    expect(await turn("m1")).toEqual({ kind: "refused", code: "workshop_closed" });
    expect(w.store.dump()).toEqual(before);
  });

  it("an already answered message is still replayed", async () => {
    await w.say(lions, "m1", "u1", "שלום", NOW - 10, "תשובה");
    await close();
    const result = await turn("m1");
    expect(result.kind).toBe("replay");
    expect(result.kind === "replay" && result.reply.text).toBe("תשובה");
    expect(await turn("m2")).toEqual({ kind: "refused", code: "workshop_closed" });
  });

  it("a team without the workshopClosed copy is refused when the workshop doc says closed", async () => {
    await w.say(lions, "m1", "u1", "שלום", NOW - 10, "תשובה");
    // Closed before the copy existed: only the workshop doc changes, the team doc has no field.
    await w.store.set(paths.workshop(w.workshop.id), { status: "closed" }, { merge: true });
    expect(w.store.dump()[paths.team(lions.id)]?.workshopClosed).not.toBe(true);
    const before = w.store.dump();
    expect(await turn("m2")).toEqual({ kind: "refused", code: "workshop_closed" });
    expect(w.store.dump()).toEqual(before);
    // An answered message is still replayed.
    const replay = await turn("m1");
    expect(replay.kind === "replay" && replay.reply.text).toBe("תשובה");
  });

  it("works again after reopening", async () => {
    await close();
    await createWorkshopRepository(w.store).setStatus(w.workshop.id, "open");
    expect((await turn("m3")).kind).toBe("start");
  });
});

describe("stage moves and brief saves in a closed workshop", () => {
  const stage = (body: object, uid = "u1") =>
    stageRoute.POST(post("/api/stage", uid, { projectId: lions.projectId, ...body }));

  it("every stage action is refused with 409 workshop_closed", async () => {
    await close();
    for (const body of [
      { action: "confirm" },
      { action: "dismiss" },
      { action: "back", to: "empathy" },
    ]) {
      const response = await stage(body);
      expect(response.status).toBe(409);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(await response.json()).toEqual({ ok: false, code: "workshop_closed" });
    }
  });

  it("checks inside the stage transaction: a close that lands in flight is refused", async () => {
    const transaction = w.store.transaction.bind(w.store);
    vi.spyOn(w.store, "transaction").mockImplementationOnce(async (fn) => {
      // The admin closes the workshop after the request started, before its transaction.
      await w.store.set(paths.workshop(w.workshop.id), { status: "closed" }, { merge: true });
      return transaction(fn);
    });
    const response = await stage({ action: "dismiss" });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ ok: false, code: "workshop_closed" });
  });

  it("runStageAction refuses on the team copy or the workshop doc, and writes nothing", async () => {
    const action = () =>
      runStageAction(w.store, {
        uid: "u1",
        body: { projectId: lions.projectId, action: "dismiss" },
        now: NOW,
      });
    expect((await action()).result).toMatchObject({ ok: true });
    await w.store.set(paths.team(lions.id), { workshopClosed: true }, { merge: true });
    expect((await action()).result).toEqual({ ok: false, code: "workshop_closed" });
    await w.store.set(paths.team(lions.id), { workshopClosed: false }, { merge: true });
    await w.store.set(paths.workshop(w.workshop.id), { status: "closed" }, { merge: true });
    const before = w.store.dump();
    expect((await action()).result).toEqual({ ok: false, code: "workshop_closed" });
    expect(w.store.dump()).toEqual(before);
  });

  it("a non-member still gets forbidden, not workshop_closed (nothing leaks)", async () => {
    await close();
    expect(await isWorkshopClosedForMember(w.store, lions.projectId, "u2")).toBe(false);
    const response = await stage({ action: "dismiss" }, "u2");
    expect(await response.json()).toEqual({ ok: false, code: "forbidden" });
  });

  it("open workshops are not affected", async () => {
    const response = await stage({ action: "dismiss" });
    expect(response.status).toBe(200);
  });

  const saveBrief = () =>
    briefRoute.POST(
      post("/api/brief", "u1", {
        projectId: lions.projectId,
        baseVersionId: null,
        content: {
          customer: "ספריית הקמפוס",
          stakeholders: "",
          problems: "",
          findings: "",
          unknowns: "",
          notes: "",
          source: "none",
        },
        pasted: false,
        pastedLength: 0,
      }),
    );

  it("a brief save is refused when ONLY the workshop doc says closed (no team copy)", async () => {
    await w.store.set(paths.workshop(w.workshop.id), { status: "closed" }, { merge: true });
    expect(w.store.dump()[paths.team(lions.id)]?.workshopClosed).not.toBe(true);
    const before = w.store.dump();
    const response = await saveBrief();
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ ok: false, code: "workshop_closed" });
    expect(w.store.dump()).toEqual(before);
  });

  it("brief saves are refused with 409 workshop_closed; reading still works", async () => {
    const save = saveBrief;
    await close();
    const response = await save();
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ ok: false, code: "workshop_closed" });
    expect(Object.keys(w.store.dump()).some((p) => p.startsWith("briefs/"))).toBe(false);
    const read = await briefRoute.GET(
      new Request(`http://test/api/brief?projectId=${lions.projectId}`, {
        headers: { Authorization: "Bearer tok-u1" },
      }),
    );
    expect(await read.json()).toEqual({ ok: true, brief: null });

    await createWorkshopRepository(w.store).setStatus(w.workshop.id, "open");
    expect((await save()).status).toBe(200);
  });

  it("reads the project doc for the closed check (old projects without a team id are open)", async () => {
    await w.store.set(projectPath(lions), { teamId: "" }, { merge: true });
    await close();
    expect(await isWorkshopClosedForMember(w.store, lions.projectId, "u1")).toBe(false);
  });
});
