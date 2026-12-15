import { describe, expect, it } from "vitest";
import { postPresence, PRESENCE_URL, type FetchLike } from "./client";

const respond =
  (status: number, body: unknown, seen: { url?: string; init?: RequestInit } = {}): FetchLike =>
  async (url, init) => {
    seen.url = url;
    seen.init = init;
    return new Response(JSON.stringify(body), { status });
  };

describe("postPresence", () => {
  it("posts {} with the bearer token and reads the answer", async () => {
    const seen: { url?: string; init?: RequestInit } = {};
    const since = [{ kind: "stage", stage: "define" }];
    const result = await postPresence(
      async () => "tok",
      respond(200, { ok: true, previousSeenAt: 5, since }, seen),
    );
    expect(result).toEqual({ ok: true, previousSeenAt: 5, since });
    expect(seen.url).toBe(PRESENCE_URL);
    expect(seen.init?.body).toBe("{}");
    expect((seen.init?.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });

  it("never throws", async () => {
    expect(await postPresence(async () => null)).toEqual({ ok: false, code: "unauthorized" });
    expect(
      await postPresence(async () => "t", respond(404, { ok: false, code: "no_team" })),
    ).toEqual({ ok: false, code: "no_team" });
    const broken: FetchLike = async () => {
      throw new Error("offline");
    };
    expect(await postPresence(async () => "t", broken)).toEqual({ ok: false, code: "unknown" });
  });
});
