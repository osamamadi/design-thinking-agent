// The reflection questionnaire (docs/must-list-contract.md A3): the definition, availability,
// body parsing, storage and the event, through the REAL route handlers (Firebase Admin mocked:
// token -> uid, admin store -> memory store) and the client functions that call them.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createWorld, type World } from "@/lib/admin/test-world";
import { createWorkshopRepository } from "@/lib/data/workshops";
import { createUserRepository } from "@/lib/data/users";
import { paths } from "@/lib/data/paths";
import type { QuestionnaireAnswer, QuestionnaireDefinition, Team } from "@/lib/types";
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

const [A, B] = QUESTIONNAIRE.items.map((item) => item.id);
const NOW = 1_800_000_000_000;

const verified: QuestionnaireDefinition = { ...QUESTIONNAIRE, verified: true };
const unverified: QuestionnaireDefinition = { ...QUESTIONNAIRE, verified: false };

/** Every item answered with `answer`, with optional overrides. */
const all = (
  answer: QuestionnaireAnswer = "agree",
  overrides: Record<string, QuestionnaireAnswer> = {},
): Record<string, QuestionnaireAnswer> => ({
  ...Object.fromEntries(QUESTIONNAIRE.items.map((item) => [item.id, answer])),
  ...overrides,
});
/** Every item answered except the first one. */
const withoutA = () => Object.fromEntries(Object.entries(all()).filter(([id]) => id !== A));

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
  it("holds the paper's 15 closed items: Empathy 4, Divergent 5, Convergent 3, Prototype 3, verified", () => {
    expect(QUESTIONNAIRE.verified).toBe(true);
    expect(QUESTIONNAIRE.source).not.toMatch(/PLACEHOLDER/);
    expect(QUESTIONNAIRE.answerLabels).toEqual({ agree: "Agree", disagree: "Disagree" });
    const bySection = new Map<string, number>();
    for (const item of QUESTIONNAIRE.items) bySection.set(item.section, (bySection.get(item.section) ?? 0) + 1);
    expect([...bySection]).toEqual([
      ["The Empathy Phase", 4],
      ["The Ideation Phase - Divergent Thinking", 5],
      ["The Ideation Phase - Convergent Thinking", 3],
      ["The Prototype Phase", 3],
    ]);
    expect(QUESTIONNAIRE.items).toHaveLength(15);
    // Word for word from the paper's file, including its own wording.
    expect(QUESTIONNAIRE.items.map((i) => i.text)).toContain(
      "The Ideation - Convergent Phase allowed my team to arrive to agreed solutions",
    );
    expect(QUESTIONNAIRE.items[0].text).toBe("The Empathy Phase allowed me to better understand and define the challenge");
    expect(QUESTIONNAIRE.items.some((i) => i.he.includes("PLACEHOLDER"))).toBe(false);
    // No open questions and no Define or Test section.
    expect(QUESTIONNAIRE.items.some((i) => /GenAI|prompts|topic|insights|Define|Test/.test(i.text))).toBe(false);
  });

  it("has unique, path-safe ids, non-empty sections, texts, translations and both answer labels", () => {
    const ids = QUESTIONNAIRE.items.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => /^[A-Za-z0-9_-]{1,40}$/.test(id))).toBe(true);
    // "submitted_at", "team" and "participant" are export columns: an item id must not clash.
    expect(ids.some((id) => ["team", "participant", "submitted_at"].includes(id))).toBe(false);
    expect(QUESTIONNAIRE.items.every((item) => item.section.trim() !== "")).toBe(true);
    expect(QUESTIONNAIRE.items.every((item) => item.text.trim() !== "")).toBe(true);
    expect(QUESTIONNAIRE.items.every((item) => item.he.trim() !== "")).toBe(true);
    expect(QUESTIONNAIRE.answerLabels.agree.trim()).not.toBe("");
    expect(QUESTIONNAIRE.answerLabels.disagree.trim()).not.toBe("");
  });

  it("an unverified questionnaire is never available in production", () => {
    expect(isQuestionnaireAvailable(unverified, "production")).toBe(false);
    expect(isQuestionnaireAvailable(unverified, "development")).toBe(true);
    expect(isQuestionnaireAvailable(unverified, "test")).toBe(true);
    expect(isQuestionnaireAvailable(verified, "production")).toBe(true);
  });
});

describe("parseQuestionnaireBody", () => {
  it("accepts every item answered with agree / disagree", () => {
    const answers = all("agree", { [B]: "disagree" });
    expect(parseQuestionnaireBody({ answers })).toEqual({ answers });
  });

  it.each([
    null,
    [],
    {},
    { answers: {} },
    { answers: [] },
    { answers: { [A]: "agree" } },
    { answers: withoutA() },
    { answers: { ...withoutA(), nope: "agree" } },
    { answers: { ...all(), nope: "agree" } },
    { answers: all("maybe" as QuestionnaireAnswer) },
    { answers: { ...all(), [A]: true } },
    { answers: all(), extra: 1 },
    { answers: { __proto__: "agree" } },
  ])("refuses %j", (body) => {
    expect(parseQuestionnaireBody(body)).toBeNull();
  });
});

describe("storage and the event", () => {
  it("all items answered: stored server-only per workshop and student, keyed by id, with the event", async () => {
    const answers = all("agree", { [B]: "disagree" });
    const result = await submitQuestionnaire(w.store, student("u1"), { answers }, NOW);
    expect(result).toEqual({ ok: true, submittedAt: NOW });
    const dump = w.store.dump();
    expect(dump[questionnairePath(w.workshop.id, "u1")]).toEqual({
      workshopId: w.workshop.id,
      uid: "u1",
      teamId: lions.id,
      answers,
      submittedAt: NOW,
      source: QUESTIONNAIRE.source,
    });
    expect(Object.keys(answers).sort()).toEqual(QUESTIONNAIRE.items.map((i) => i.id).sort());
    const events = Object.entries(dump).filter(([path]) =>
      path.startsWith(`${paths.project({ projectId: lions.projectId })}/events/`),
    );
    expect(events.map(([, e]) => e)).toEqual([
      {
        type: "questionnaire_submitted",
        at: NOW,
        authorUid: "u1",
        data: { answered: QUESTIONNAIRE.items.length },
      },
    ]);
  });

  it("a missing item or an unknown item is refused and nothing is saved", async () => {
    const before = JSON.stringify(w.store.dump());
    const missing = await submitQuestionnaire(w.store, student("u1"), { answers: withoutA() }, 1);
    expect(missing).toEqual({ ok: false, code: "invalid_request" });
    const unknown = await submitQuestionnaire(
      w.store,
      student("u1"),
      { answers: { ...withoutA(), nope: "agree" } },
      1,
    );
    expect(unknown).toEqual({ ok: false, code: "invalid_request" });
    expect(JSON.stringify(w.store.dump())).toBe(before);
  });

  it("a resubmit overwrites the earlier answers", async () => {
    await submitQuestionnaire(w.store, student("u1"), { answers: all("agree") }, 1);
    await submitQuestionnaire(w.store, student("u1"), { answers: all("disagree") }, 2);
    expect(await readQuestionnaire(w.store, student("u1"))).toEqual({
      ok: true,
      available: true,
      answers: all("disagree"),
      submittedAt: 2,
    });
  });

  it("works after the workshop was closed (the end screen)", async () => {
    await createWorkshopRepository(w.store).setStatus(w.workshop.id, "closed");
    const result = await submitQuestionnaire(w.store, student("u1"), { answers: all() }, 5);
    expect(result.ok).toBe(true);
  });

  it("refuses: not a student, no team, unknown body, placeholder in production", async () => {
    const body = { answers: all() };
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
    const prod = { nodeEnv: "production", definition: unverified };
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
    const saved = await postQuestionnaire(all("agree", { [A]: "disagree" }), as("u1"), viaRoute);
    expect(saved.ok).toBe(true);
    const read = await fetchQuestionnaire(as("u1"), viaRoute);
    expect(read).toMatchObject({ ok: true, answers: all("agree", { [A]: "disagree" }) });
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
    expect(await postQuestionnaire(all(), as("u2"), viaRoute)).toEqual({
      ok: false,
      code: "no_team",
    });
    expect(await postQuestionnaire({ nope: "agree" }, as("u1"), viaRoute)).toEqual({
      ok: false,
      code: "invalid_request",
    });
    expect(await postQuestionnaire(withoutA(), as("u1"), viaRoute)).toEqual({
      ok: false,
      code: "invalid_request",
    });
    vi.stubEnv("ADMIN_EMAILS", "boss@school.example");
    expect(await postQuestionnaire(all(), as("boss"), viaRoute)).toEqual({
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
