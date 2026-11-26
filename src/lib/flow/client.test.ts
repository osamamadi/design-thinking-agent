import { describe, expect, it } from "vitest";
import { acceptFlow, getFlow, postFlow, type FetchLike } from "./client";

const token = async () => "t";
const respond =
  (status: number, body: unknown, headers?: Record<string, string>): FetchLike =>
  async () =>
    new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers });

const throttled = (extra: object = {}) => ({ ok: false, code: "too_many_attempts", ...extra });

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

  it("other errors never carry it", async () => {
    expect(await join(respond(404, { ok: false, code: "not_found", retryAfterSec: 9 }))).toEqual({
      ok: false,
      code: "not_found",
    });
  });
});

describe("flow client: team payloads", () => {
  it("needs the room code; leave adds `deleted`", async () => {
    const team = (body: unknown) =>
      postFlow("/api/team", { action: "leave" }, token, acceptFlow.team, respond(200, body));
    expect(await team({ ok: true, teamId: "t1", projectId: "p1" })).toEqual({
      ok: false,
      code: "unknown",
    });
    expect(
      await team({ ok: true, teamId: "t1", projectId: "p1", teamCode: "0042", deleted: true }),
    ).toEqual({ ok: true, teamId: "t1", projectId: "p1", teamCode: "0042", deleted: true });
  });
});

describe("getFlow /api/rooms", () => {
  const rooms = [{ id: "r1", name: "Room", firstNames: ["Dana"], memberCount: 1 }];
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

  it("rejects malformed rows and maps errors", async () => {
    const badRow = { ...rooms[0], memberCount: "1" };
    expect(await get(respond(200, { ok: true, rooms: [badRow], updatedAt: 1 }))).toEqual({
      ok: false,
      code: "unknown",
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
