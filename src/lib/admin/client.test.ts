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
