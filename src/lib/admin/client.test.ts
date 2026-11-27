import { describe, expect, it } from "vitest";
import { normalizeWorkshopName, parseCreateWorkshopBody, parseWorkshopStatusBody } from "./access";
import { acceptAdmin, adminPaths, adminRequest, fetchExport, fileNameFrom } from "./client";

const token = async () => "tok";
const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe("admin client", () => {
  it("sends the token and returns the payload", async () => {
    let seen: RequestInit | undefined;
    const result = await adminRequest(
      adminPaths.workshops(),
      { method: "POST", body: { name: "A" } },
      token,
      acceptAdmin.workshop,
      (_path, init) => {
        seen = init;
        return json(200, { ok: true, workshop: { id: "w1" } });
      },
    );
    expect(result).toEqual({ ok: true, workshop: { id: "w1" } });
    expect((seen?.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect(seen?.body).toBe('{"name":"A"}');
  });

  it("never throws and maps failures to codes", async () => {
    const get = { method: "GET" } as const;
    const path = adminPaths.workshop("w1");
    expect(await adminRequest(path, get, async () => null, acceptAdmin.empty)).toEqual({
      ok: false,
      code: "unauthorized",
    });
    const boom = () => Promise.reject(new Error("offline"));
    expect(await adminRequest(path, get, token, acceptAdmin.empty, boom)).toEqual({
      ok: false,
      code: "unknown",
    });
    const html = () => Promise.resolve(new Response("<html>", { status: 404 }));
    expect(await adminRequest(path, get, token, acceptAdmin.empty, html)).toEqual({
      ok: false,
      code: "not_found",
    });
    const coded = () => json(404, { ok: false, code: "not_found" });
    expect(await adminRequest(path, get, token, acceptAdmin.empty, coded)).toEqual({
      ok: false,
      code: "not_found",
    });
    const odd = () => json(200, { ok: true });
    expect(await adminRequest(path, get, token, acceptAdmin.teamDetail, odd)).toEqual({
      ok: false,
      code: "unknown",
    });
  });

  it("downloads the export as a blob with the server's file name", async () => {
    const csv = () =>
      Promise.resolve(
        new Response("﻿a,b\r\n", {
          status: 200,
          headers: { "Content-Disposition": 'attachment; filename="spring-events.csv"' },
        }),
      );
    const ok = await fetchExport("w1", "events", token, csv);
    expect(ok.ok && ok.fileName).toBe("spring-events.csv");
    const denied = () => json(404, { ok: false, code: "not_found" });
    expect(await fetchExport("w1", "events", token, denied)).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(fileNameFrom(null, "events.csv")).toBe("events.csv");
    expect(adminPaths.export("w1", "participants")).toBe(
      "/api/admin/workshops/w1/export?file=participants",
    );
  });
});

describe("admin member move / remove (client)", () => {
  const post = { method: "POST", body: { action: "remove", uid: "u1" } } as const;

  it("posts to the team's members route and returns `deleted`", async () => {
    let path = "";
    let seen: RequestInit | undefined;
    const result = await adminRequest(
      adminPaths.members("t 1"),
      { method: "POST", body: { action: "move", uid: "u1", toTeamId: "t2" } },
      token,
      acceptAdmin.deleted,
      (p, init) => {
        path = p;
        seen = init;
        return json(200, { ok: true, deleted: true });
      },
    );
    expect(result).toEqual({ ok: true, deleted: true });
    expect(path).toBe("/api/admin/teams/t%201/members");
    expect(seen?.body).toBe('{"action":"move","uid":"u1","toTeamId":"t2"}');
  });

  it("maps room-full and odd answers", async () => {
    const path = adminPaths.members("t1");
    const full = () => json(409, { ok: false, code: "team_full" });
    expect(await adminRequest(path, post, token, acceptAdmin.deleted, full)).toEqual({
      ok: false,
      code: "team_full",
    });
    const odd = () => json(200, { ok: true });
    expect(await adminRequest(path, post, token, acceptAdmin.deleted, odd)).toEqual({
      ok: false,
      code: "unknown",
    });
  });
});

describe("admin room password reset (client)", () => {
  const reset = (fetchImpl: (path: string, init: RequestInit) => Promise<Response>) =>
    adminRequest(
      adminPaths.password("t 1"),
      { method: "POST", body: { password: "New-pass-1" } },
      token,
      acceptAdmin.empty,
      fetchImpl,
    );

  it("posts { password } to the team's password route", async () => {
    let path = "";
    let seen: RequestInit | undefined;
    const result = await reset((p, init) => {
      path = p;
      seen = init;
      return json(200, { ok: true });
    });
    expect(result).toEqual({ ok: true });
    expect(path).toBe("/api/admin/teams/t%201/password");
    expect(seen?.method).toBe("POST");
    expect(seen?.body).toBe('{"password":"New-pass-1"}');
    expect((seen?.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
  });

  it("passes invalid_password / not_found through; an HTML 400 is invalid_request", async () => {
    expect(await reset(() => json(400, { ok: false, code: "invalid_password" }))).toEqual({
      ok: false,
      code: "invalid_password",
    });
    expect(await reset(() => json(404, { ok: false, code: "not_found" }))).toEqual({
      ok: false,
      code: "not_found",
    });
    const html = () => Promise.resolve(new Response("<html>", { status: 400 }));
    expect(await reset(html)).toEqual({ ok: false, code: "invalid_request" });
  });
});

describe("admin bodies", () => {
  it("validates workshop names and status", () => {
    expect(parseCreateWorkshopBody({ name: "  Spring   2026 " })).toEqual({ name: "Spring 2026" });
    expect(parseCreateWorkshopBody({ name: "   " })).toBeNull();
    expect(parseCreateWorkshopBody({ name: 5 })).toBeNull();
    expect(normalizeWorkshopName("א".repeat(80))).toHaveLength(80);
    expect(normalizeWorkshopName("א".repeat(81))).toBeNull();
    expect(parseWorkshopStatusBody({ status: "closed" })).toEqual({ status: "closed" });
    expect(parseWorkshopStatusBody({ status: "deleted" })).toBeNull();
    expect(parseWorkshopStatusBody(null)).toBeNull();
  });
});
