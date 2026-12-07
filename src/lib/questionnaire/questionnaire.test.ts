// The reflection questionnaire (docs/must-list-contract.md A3): the definition, availability,
// body parsing, storage and the event, through the REAL route handlers (Firebase Admin mocked:
// token -> uid, admin store -> memory store) and the client functions that call them.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createWorld, type World } from "@/lib/admin/test-world";
import { createWorkshopRepository } from "@/lib/data/workshops";
import { createUserRepository } from "@/lib/data/users";
import { paths } from "@/lib/data/paths";
import type { QuestionnaireDefinition, Team } from "@/lib/types";
import { fetchQuestionnaire, postQuestionnaire, type FetchLike } from "./client";
import { QUESTIONNAIRE } from "./items";
import {
  isQuestionnaireAvailable,
  parseQuestionnaireBody,
  questionnairePath,
  readQuestionnaire,
  submitQuestionnaire,
} from "./server";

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

const route = await import("@/app/api/questionnaire/route");

const [A, B, C] = QUESTIONNAIRE.items.map((item) => item.id);
const NOW = 1_800_000_000_000;

const verified: QuestionnaireDefinition = { ...QUESTIONNAIRE, verified: true };

let w: World;
let lions: Team;

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  w = await createWorld();
  await w.addStudent("u1", "Dana", 1);
  await w.addStudent("u2", "Omer", 2);
  lions = await w.team("Lions", "u1", 100);
  const users = createUserRepository(w.store);
  await users.setActiveWorkshop("u1", { id: w.workshop.id, name: w.workshop.name });
  await users.setActiveWorkshop("u2", { id: w.workshop.id, name: w.workshop.name });
  mocks.store = w.store;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const viaRoute: FetchLike = async (input, init) => {
  const request = new Request(`http://test${input}`, init);
  return request.method === "GET" ? route.GET(request) : route.POST(request);
};
const as = (uid: string) => async () => `tok-${uid}`;
const student = (uid: string) => ({ uid, role: "student" as const });

describe("the definition", () => {
  it("is a clearly marked placeholder until the owner's file is in", () => {
    expect(QUESTIONNAIRE.verified).toBe(false);
    expect(QUESTIONNAIRE.source).toMatch(/PLACEHOLDER/);
    expect(QUESTIONNAIRE.items.every((item) => item.text.startsWith("PLACEHOLDER"))).toBe(true);
  });

  it("has unique, path-safe ids, non-empty texts and both answer labels", () => {
    const ids = QUESTIONNAIRE.items.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => /^[A-Za-z0-9_-]{1,40}$/.test(id))).toBe(true);
    expect(QUESTIONNAIRE.items.every((item) => item.text.trim() !== "")).toBe(true);
    expect(QUESTIONNAIRE.answerLabels.agree.trim()).not.toBe("");
    expect(QUESTIONNAIRE.answerLabels.disagree.trim()).not.toBe("");
  });

  it("an unverified questionnaire is never available in production", () => {
    expect(isQuestionnaireAvailable(QUESTIONNAIRE, "production")).toBe(false);
    expect(isQuestionnaireAvailable(QUESTIONNAIRE, "development")).toBe(true);
    expect(isQuestionnaireAvailable(QUESTIONNAIRE, "test")).toBe(true);
    expect(isQuestionnaireAvailable(verified, "production")).toBe(true);
  });
});

describe("parseQuestionnaireBody", () => {
  it("accepts any non-empty subset of known items with agree / disagree", () => {
    expect(parseQuestionnaireBody({ answers: { [A]: "agree" } })).toEqual({
      answers: { [A]: "agree" },
    });
    expect(parseQuestionnaireBody({ answers: { [A]: "agree", [B]: "disagree", [C]: "agree" } }))
      .toBeTruthy();
  });

  it.each([
    null,
    [],
    {},
    { answers: {} },
    { answers: [] },
    { answers: { nope: "agree" } },
    { answers: { [A]: "maybe" } },
    { answers: { [A]: true } },
    { answers: { [A]: "agree" }, extra: 1 },
    { answers: { __proto__: "agree" } },
  ])("refuses %j", (body) => {
    expect(parseQuestionnaireBody(body)).toBeNull();
  });
});

describe("storage and the event", () => {
  it("stores the answers server-only per workshop and student, with the event", async () => {
    const result = await submitQuestionnaire(w.store, student("u1"), {
      answers: { [A]: "agree", [B]: "disagree" },
    }, NOW);
    expect(result).toEqual({ ok: true, submittedAt: NOW });
    const dump = w.store.dump();
    expect(dump[questionnairePath(w.workshop.id, "u1")]).toEqual({
      workshopId: w.workshop.id,
      uid: "u1",
      teamId: lions.id,
      answers: { [A]: "agree", [B]: "disagree" },
      submittedAt: NOW,
      source: QUESTIONNAIRE.source,
    });
    const events = Object.entries(dump).filter(([path]) =>
      path.startsWith(`${paths.project({ projectId: lions.projectId })}/events/`),
    );
    expect(events.map(([, e]) => e)).toEqual([
      { type: "questionnaire_submitted", at: NOW, authorUid: "u1", data: { answered: 2 } },
    ]);
  });

  it("a resubmit overwrites the earlier answers", async () => {
    await submitQuestionnaire(w.store, student("u1"), { answers: { [A]: "agree", [B]: "agree" } }, 1);
    await submitQuestionnaire(w.store, student("u1"), { answers: { [C]: "disagree" } }, 2);
    expect(await readQuestionnaire(w.store, student("u1"))).toEqual({
      ok: true,
      available: true,
      answers: { [C]: "disagree" },
      submittedAt: 2,
    });
  });

  it("works after the workshop was closed (the end screen)", async () => {
    await createWorkshopRepository(w.store).setStatus(w.workshop.id, "closed");
    const result = await submitQuestionnaire(w.store, student("u1"), { answers: { [A]: "agree" } }, 5);
    expect(result.ok).toBe(true);
  });

  it("refuses: not a student, no team, unknown body, placeholder in production", async () => {
    const body = { answers: { [A]: "agree" as const } };
    expect(await submitQuestionnaire(w.store, { uid: "boss", role: "admin" }, body, 1)).toEqual({
      ok: false,
      code: "forbidden",
    });
    expect(await submitQuestionnaire(w.store, student("u2"), body, 1)).toEqual({
      ok: false,
      code: "no_team",
    });
    expect(await submitQuestionnaire(w.store, student("u1"), null, 1)).toEqual({
      ok: false,
      code: "invalid_request",
    });
    const prod = { nodeEnv: "production" };
    expect(await submitQuestionnaire(w.store, student("u1"), body, 1, prod)).toEqual({
      ok: false,
      code: "not_available",
    });
    expect(await readQuestionnaire(w.store, student("u1"), prod)).toEqual({
      ok: true,
      available: false,
      answers: {},
      submittedAt: null,
    });
    expect(
      await submitQuestionnaire(w.store, student("u1"), body, 1, { ...prod, definition: verified }),
    ).toMatchObject({ ok: true });
    expect(Object.keys(w.store.dump()).filter((p) => p.startsWith("questionnaires/"))).toEqual([
      questionnairePath(w.workshop.id, "u1"),
    ]);
  });

  it("reading drops answers to items that are no longer in the definition", async () => {
    await w.store.set(questionnairePath(w.workshop.id, "u1"), {
      workshopId: w.workshop.id,
      uid: "u1",
      teamId: lions.id,
      answers: { [A]: "agree", old_item: "agree", [B]: "nonsense" },
      submittedAt: 9,
    });
    expect(await readQuestionnaire(w.store, student("u1"))).toMatchObject({
      answers: { [A]: "agree" },
      submittedAt: 9,
    });
  });
});

describe("/api/questionnaire", () => {
  it("GET then POST then GET, never cached", async () => {
    expect(await fetchQuestionnaire(as("u1"), viaRoute)).toEqual({
      ok: true,
      available: true,
      answers: {},
      submittedAt: null,
    });
    const saved = await postQuestionnaire({ [A]: "disagree" }, as("u1"), viaRoute);
    expect(saved.ok).toBe(true);
    const read = await fetchQuestionnaire(as("u1"), viaRoute);
    expect(read).toMatchObject({ ok: true, answers: { [A]: "disagree" } });
    const response = await route.GET(
      new Request("http://test/api/questionnaire", { headers: { Authorization: "Bearer tok-u1" } }),
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("maps every refusal to its status and code", async () => {
    expect(await fetchQuestionnaire(async () => null, viaRoute)).toEqual({
      ok: false,
      code: "unauthorized",
    });
    expect(await postQuestionnaire({ [A]: "agree" }, as("u2"), viaRoute)).toEqual({
      ok: false,
      code: "no_team",
    });
    expect(await postQuestionnaire({ nope: "agree" }, as("u1"), viaRoute)).toEqual({
      ok: false,
      code: "invalid_request",
    });
    vi.stubEnv("ADMIN_EMAILS", "boss@school.example");
    expect(await postQuestionnaire({ [A]: "agree" }, as("boss"), viaRoute)).toEqual({
      ok: false,
      code: "forbidden",
    });
    const send = (body: string) =>
      route.POST(
        new Request("http://test/api/questionnaire", {
          method: "POST",
          headers: { Authorization: "Bearer tok-u1" },
          body,
        }),
      );
    const bad = await send("{not json");
    expect(bad.status).toBe(400);
    const huge = await send(JSON.stringify({ answers: { [A]: "agree" }, pad: "x".repeat(20_000) }));
    expect(huge.status).toBe(400);
  });

  it("an admin viewing as a student is a student", async () => {
    vi.stubEnv("ADMIN_EMAILS", "u1@school.example");
    const response = await route.GET(
      new Request("http://test/api/questionnaire", {
        headers: { Authorization: "Bearer tok-u1", "x-view-as": "student" },
      }),
    );
    expect(response.status).toBe(200);
  });

  it("the client never throws on a network failure or an HTML answer", async () => {
    const down: FetchLike = async () => {
      throw new TypeError("offline");
    };
    expect(await fetchQuestionnaire(as("u1"), down)).toEqual({ ok: false, code: "unknown" });
    const html: FetchLike = async () => new Response("<html>", { status: 502 });
    expect(await postQuestionnaire({ [A]: "agree" }, as("u1"), html)).toEqual({
      ok: false,
      code: "unknown",
    });
  });
});
