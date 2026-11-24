import { describe, expect, it } from "vitest";
import { parseStageActionBody } from "./body";
import { requestStageAction, type FetchLike } from "./request";

const body = { conversationId: "c1", action: "confirm" } as const;
const token = async () => "tok";
const respond =
  (status: number, data: unknown): FetchLike =>
  async () =>
    new Response(JSON.stringify(data), { status });

describe("parseStageActionBody", () => {
  it("accepts the three actions and rejects anything else", () => {
    expect(parseStageActionBody({ conversationId: "c1", action: "confirm" })).toEqual(body);
    expect(parseStageActionBody({ conversationId: "c1", action: "dismiss", x: 1 })).toEqual({
      conversationId: "c1",
      action: "dismiss",
    });
    expect(parseStageActionBody({ conversationId: "c1", action: "back", to: "define" })).toEqual({
      conversationId: "c1",
      action: "back",
      to: "define",
    });
    expect(parseStageActionBody({ conversationId: "c1", action: "back", to: "mars" })).toBeNull();
    expect(parseStageActionBody({ conversationId: "c1", action: "jump" })).toBeNull();
    expect(parseStageActionBody({ conversationId: "../x", action: "confirm" })).toBeNull();
    expect(parseStageActionBody(null)).toBeNull();
  });
});

describe("requestStageAction", () => {
  it("sends the token and body and returns the new stage", async () => {
    let seen: RequestInit | undefined;
    const result = await requestStageAction(body, token, async (_url, init) => {
      seen = init;
      return new Response(JSON.stringify({ ok: true, stage: "define" }), { status: 200 });
    });
    expect(result).toEqual({ ok: true, stage: "define" });
    expect((seen?.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect(JSON.parse(String(seen?.body))).toEqual(body);
  });

  it("maps errors to codes and never throws", async () => {
    expect(
      await requestStageAction(body, token, respond(403, { ok: false, code: "not_allowed" })),
    ).toEqual({ ok: false, code: "not_allowed" });
    expect(await requestStageAction(body, token, respond(404, "nope"))).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(
      await requestStageAction(body, token, async () => {
        throw new TypeError("offline");
      }),
    ).toEqual({ ok: false, code: "network" });
    expect(await requestStageAction(body, async () => null)).toEqual({
      ok: false,
      code: "unauthorized",
    });
  });
});
