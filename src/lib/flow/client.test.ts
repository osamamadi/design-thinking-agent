import { describe, expect, it } from "vitest";
import { acceptFlow, getFlow, postFlow, teamBody, type FetchLike } from "./client";

const token = async () => "t";
const respond =
  (status: number, body: unknown, headers?: Record<string, string>): FetchLike =>
  async () =>
    new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers });

const throttled = (extra: object = {}) => ({ ok: false, code: "too_many_attempts", ...extra });

describe("postFlow (client)", () => {
  it("sends the JSON body with the token and returns the payload", async () => {
    let seen: RequestInit | undefined;
    const ok = await postFlow(
      "/api/team",
      teamBody.join("t1", "Lions-42"),
      token,
      acceptFlow.team,
      async (_p, init) => {
        seen = init;
        return new Response(JSON.stringify({ ok: true, teamId: "t1", projectId: "p1" }));
      },
    );
    expect(ok).toEqual({ ok: true, teamId: "t1", projectId: "p1" });
    expect(seen?.body).toBe('{"action":"join","teamId":"t1","password":"Lions-42"}');
    expect(seen?.cache).toBe("no-store");
    const headers = new Headers(seen?.headers);
    expect(headers.get("Authorization")).toBe("Bearer t");
    expect(headers.get("Content-Type")).toBe("application/json");
  });

  it("returns the server code or a status-mapped code; never throws", async () => {
    const team = (fetchImpl: FetchLike) =>
      postFlow("/api/team", teamBody.leave(), token, acceptFlow.team, fetchImpl);
    expect(await team(respond(409, { ok: false, code: "team_full" }))).toEqual({
      ok: false,
      code: "team_full",
    });
    expect(
      await postFlow("/api/consent", {}, token, acceptFlow.empty, respond(403, "nope")),
    ).toEqual({ ok: false, code: "forbidden" });
    expect(
      await postFlow("/api/consent", {}, token, acceptFlow.empty, async () => {
        throw new TypeError("offline");
      }),
    ).toEqual({ ok: false, code: "unknown" });
    expect(await postFlow("/api/session", {}, async () => null, acceptFlow.session)).toEqual({
      ok: false,
      code: "unauthorized",
    });
  });

  it("passes the v2 room-password codes through", async () => {
    const team = (status: number, code: string) =>
      postFlow(
        "/api/team",
        teamBody.join("t1", "x"),
        token,
        acceptFlow.team,
        respond(status, {
          ok: false,
          code,
        }),
      );
    expect(await team(403, "wrong_password")).toEqual({ ok: false, code: "wrong_password" });
    expect(await team(400, "invalid_password")).toEqual({ ok: false, code: "invalid_password" });
    expect(await team(409, "room_not_open")).toEqual({ ok: false, code: "room_not_open" });
    expect(await team(409, "name_taken")).toEqual({ ok: false, code: "name_taken" });
    // The removed v1 code is not a known code any more: mapped from the status.
    expect(await team(403, "wrong_code")).toEqual({ ok: false, code: "forbidden" });
  });
});

describe("team bodies", () => {
  it("match the contract's TeamActionBody", () => {
    expect(teamBody.create("Lions", "pa ss")).toEqual({
      action: "create",
      name: "Lions",
      password: "pa ss",
    });
    expect(teamBody.join("t1", "סיסמה")).toEqual({
      action: "join",
      teamId: "t1",
      password: "סיסמה",
    });
    expect(teamBody.leave()).toEqual({ action: "leave" });
    expect(teamBody.setPassword("brand-new")).toEqual({
      action: "set_password",
      password: "brand-new",
    });
  });
});

describe("flow client: throttling", () => {
  const join = (fetchImpl: FetchLike) =>
    postFlow("/api/workshop/join", { joinCode: "123456" }, token, acceptFlow.workshop, fetchImpl);

  it("keeps retryAfterSec from the body, else the Retry-After header", async () => {
    expect(await join(respond(429, throttled({ retryAfterSec: 60 })))).toEqual(
      throttled({ retryAfterSec: 60 }),
    );
    expect(await join(respond(429, throttled(), { "Retry-After": "120" }))).toEqual(
      throttled({ retryAfterSec: 120 }),
    );
    expect(await join(respond(429, "<html>", { "Retry-After": "30" }))).toEqual(
      throttled({ retryAfterSec: 30 }),
    );
    expect(await join(respond(429, throttled({ retryAfterSec: -1 })))).toEqual(throttled());
  });

  it("keeps it for a throttled room join too; other errors never carry it", async () => {
    const room = postFlow(
      "/api/team",
      teamBody.join("t1", "nope"),
      token,
      acceptFlow.team,
      respond(429, throttled({ retryAfterSec: 240 })),
    );
    expect(await room).toEqual(throttled({ retryAfterSec: 240 }));
    expect(await join(respond(404, { ok: false, code: "not_found", retryAfterSec: 9 }))).toEqual({
      ok: false,
      code: "not_found",
    });
  });
});

describe("flow client: team payloads", () => {
  const team = (body: unknown) =>
    postFlow("/api/team", teamBody.leave(), token, acceptFlow.team, respond(200, body));

  it("needs teamId + projectId only; leave adds `deleted`; extra fields are dropped", async () => {
    expect(await team({ ok: true, teamId: "t1", projectId: "p1" })).toEqual({
      ok: true,
      teamId: "t1",
      projectId: "p1",
    });
    expect(await team({ ok: true, teamId: "t1", projectId: "p1", deleted: true })).toEqual({
      ok: true,
      teamId: "t1",
      projectId: "p1",
      deleted: true,
    });
    expect(await team({ ok: true, teamId: "t1", projectId: "p1", teamCode: "0042" })).toEqual({
      ok: true,
      teamId: "t1",
      projectId: "p1",
    });
    expect(await team({ ok: true, teamId: "t1" })).toEqual({ ok: false, code: "unknown" });
    expect(await team({ ok: true, teamId: "t1", projectId: "p1", deleted: "yes" })).toEqual({
      ok: true,
      teamId: "t1",
      projectId: "p1",
    });
  });
});

describe("getFlow /api/rooms", () => {
  const rooms = [
    { id: "r1", name: "Room", firstNames: ["Dana"], memberCount: 1, open: true },
    { id: "r2", name: "Old", firstNames: [], memberCount: 0, open: false },
  ];
  const get = (fetchImpl: FetchLike) => getFlow("/api/rooms", token, acceptFlow.rooms, fetchImpl);

  it("GETs with the token, no body, never cached", async () => {
    let seen: RequestInit | undefined;
    let path = "";
    const result = await get(async (p, init) => {
      path = p;
      seen = init;
      return new Response(JSON.stringify({ ok: true, rooms, updatedAt: 5 }));
    });
    expect(result).toEqual({ ok: true, rooms, updatedAt: 5 });
    expect(path).toBe("/api/rooms");
    expect(seen?.method).toBe("GET");
    expect(seen?.body).toBeUndefined();
    expect(seen?.cache).toBe("no-store");
    const headers = new Headers(seen?.headers);
    expect(headers.get("Authorization")).toBe("Bearer t");
    expect(headers.get("Content-Type")).toBeNull();
  });

  it("rejects the whole answer when a row lacks a boolean `open` or is malformed", async () => {
    const { open: _open, ...v1Row } = rooms[0];
    void _open;
    for (const bad of [v1Row, { ...rooms[0], open: "true" }, { ...rooms[0], memberCount: "1" }]) {
      expect(await get(respond(200, { ok: true, rooms: [rooms[1], bad], updatedAt: 1 }))).toEqual({
        ok: false,
        code: "unknown",
      });
    }
  });

  it("keeps only the known row fields and maps errors", async () => {
    const extra = { ...rooms[0], passwordHash: "scrypt$..." };
    expect(await get(respond(200, { ok: true, rooms: [extra], updatedAt: 1 }))).toEqual({
      ok: true,
      rooms: [rooms[0]],
      updatedAt: 1,
    });
    expect(await get(respond(200, { ok: true, rooms: [], updatedAt: 1 }))).toEqual({
      ok: true,
      rooms: [],
      updatedAt: 1,
    });
    expect(await get(respond(409, { ok: false, code: "no_workshop" }))).toEqual({
      ok: false,
      code: "no_workshop",
    });
    expect(await getFlow("/api/rooms", async () => null, acceptFlow.rooms)).toEqual({
      ok: false,
      code: "unauthorized",
    });
  });
});
