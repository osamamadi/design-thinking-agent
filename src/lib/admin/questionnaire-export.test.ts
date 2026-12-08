// The questionnaire export file (docs/must-list-contract.md A3): WIDE, one row per consenting
// student who submitted, one column per item id in definition order, the same pseudonyms as the
// other files, never names, emails or uids.
import { describe, expect, it } from "vitest";
import { createUserRepository } from "@/lib/data/users";
import { QUESTIONNAIRE } from "@/lib/questionnaire/items";
import { questionnairePath, submitQuestionnaire } from "@/lib/questionnaire/server";
import type { QuestionnaireAnswer } from "@/lib/types";
import { UTF8_BOM } from "./csv";
import { EXPORTED_EVENT_KEYS, messagesCsv, questionnaireHeader } from "./export";
import { loadWorkshopExport, runExport } from "./export-run";
import { createWorld } from "./test-world";

const IDS = QUESTIONNAIRE.items.map((item) => item.id);
const HEADER = questionnaireHeader(IDS).join(",");
const lines = (csv: string) => csv.replace(UTF8_BOM, "").trimEnd().split("\r\n");

/** Every item answered: `pattern[i]` for item i (cycled). */
const answers = (...pattern: QuestionnaireAnswer[]) =>
  Object.fromEntries(IDS.map((id, i) => [id, pattern[i % pattern.length]])) as Record<string, QuestionnaireAnswer>;
/** The CSV cells for the same answers, in definition order. */
const cells = (...pattern: QuestionnaireAnswer[]) => IDS.map((_, i) => pattern[i % pattern.length]).join(",");

/**
 * u1 agreed, u2 declined, u3 agreed, u4 agreed but skipped; Lions = u1 + u2, Tigers = u3 + u4.
 * Everyone but u4 submitted.
 */
async function classroom() {
  const w = await createWorld("Design Thinking 2026");
  await w.addStudent("u1", "Dana Levi", 10, true);
  await w.addStudent("u2", "Omer Cohen", 20, false);
  await w.addStudent("u3", "Noa Bar", 30, true);
  await w.addStudent("u4", "Gil Ron", 40, true);
  const lions = await w.team("Lions", "u1", 100, ["u2"]);
  const tigers = await w.team("Tigers", "u3", 200, ["u4"]);
  const users = createUserRepository(w.store);
  for (const uid of ["u1", "u2", "u3", "u4"]) {
    await users.setActiveWorkshop(uid, { id: w.workshop.id, name: w.workshop.name });
  }
  await w.say(lions, "m1", "u1", "Dana writes", 1_000, "reply");
  await w.say(tigers, "m3", "u3", "Noa writes", 3_000, "reply");
  const submit = async (uid: string, a: Record<string, QuestionnaireAnswer>, at: number) => {
    const result = await submitQuestionnaire(w.store, { uid, role: "student" }, { answers: a }, at);
    if (!result.ok) throw new Error(result.code);
  };
  await submit("u1", answers("disagree", "agree"), 5_000);
  await submit("u2", answers("agree"), 6_000);
  await submit("u3", answers("agree", "disagree"), 7_000);
  return { w, lions, tigers };
}

const exportOf = async (w: Awaited<ReturnType<typeof classroom>>["w"]) => {
  const result = await runExport(w.store, { role: "admin" }, w.workshop.id, "questionnaire");
  if (!result.ok) throw new Error(result.code);
  return result;
};

describe("questionnaire export", () => {
  it("is wide: one row per consenting student who submitted, one column per item id in order", async () => {
    const { w } = await classroom();
    const result = await exportOf(w);
    expect(result.fileName).toBe("design-thinking-2026-questionnaire.csv");
    expect(result.csv.startsWith(UTF8_BOM)).toBe(true);
    expect(HEADER).toBe(`team,participant,${IDS.join(",")},submitted_at`);
    expect(lines(result.csv)).toEqual([
      HEADER,
      `T01,P001,${cells("disagree", "agree")},1970-01-01T00:00:05.000Z`,
      `T02,P003,${cells("agree", "disagree")},1970-01-01T00:00:07.000Z`,
    ]);
  });

  it("a non-consenting or skipped student has no row", async () => {
    const { w } = await classroom();
    const csv = (await exportOf(w)).csv;
    expect(csv).not.toContain("P002"); // declined consent
    expect(csv).not.toContain("P004"); // consented, skipped the questionnaire
    expect(csv).not.toContain("06.000Z");
    // Withdrawing consent removes a student from the file; agreeing adds them.
    await w.setConsent("u1", false);
    await w.setConsent("u2", true);
    const rows = lines((await exportOf(w)).csv);
    expect(rows.some((r) => r.includes("P001"))).toBe(false);
    expect(rows.filter((r) => r.startsWith("T01,P002,"))).toEqual([
      `T01,P002,${cells("agree")},1970-01-01T00:00:06.000Z`,
    ]);
  });

  it("a stored doc from before the all-items rule: missing items empty, unknown ids dropped", async () => {
    const { w, lions } = await classroom();
    await w.store.set(questionnairePath(w.workshop.id, "u1"), {
      workshopId: w.workshop.id,
      uid: "u1",
      teamId: lions.id,
      answers: { [IDS[0]]: "agree", old_item: "disagree" },
      submittedAt: 5_000,
    });
    const row = lines((await exportOf(w)).csv)[1];
    expect(row).toBe(`T01,P001,agree${",".repeat(IDS.length - 1)},1970-01-01T00:00:05.000Z`);
    expect(row).not.toContain("old_item");
  });

  it("pseudonyms equal those in the messages file", async () => {
    const { w } = await classroom();
    const messages = lines(messagesCsv(await loadWorkshopExport(w.store, w.workshop.id)));
    const fromMessages = new Set(
      messages.slice(1).flatMap((r) => (r.split(",")[2] === "student" ? [r.split(",").slice(0, 2).join(",")] : [])),
    );
    const fromAnswers = new Set(lines((await exportOf(w)).csv).slice(1).map((r) => r.split(",").slice(0, 2).join(",")));
    expect([...fromAnswers].sort()).toEqual([...fromMessages].sort());
    expect([...fromAnswers].sort()).toEqual(["T01,P001", "T02,P003"]);
  });

  it("never writes names, emails, uids or team names", async () => {
    const { w } = await classroom();
    const csv = (await exportOf(w)).csv;
    for (const secret of ["Dana", "Omer", "Noa", "Gil", "school.example", "Lions", "Tigers", "u1", "u3"]) {
      expect(csv).not.toContain(secret);
    }
  });

  it("does not read messages or events for this file", async () => {
    const { w } = await classroom();
    const input = await loadWorkshopExport(w.store, w.workshop.id, "questionnaire");
    expect(input.teams.every((t) => t.messages.length === 0 && t.events.length === 0)).toBe(true);
    expect(input.questionnaires).toHaveLength(3);
  });

  it("a workshop with no answers has the header only; students only get not_found", async () => {
    const w = await createWorld("Empty");
    const ok = await runExport(w.store, { role: "admin" }, w.workshop.id, "questionnaire");
    expect(ok.ok && lines(ok.csv)).toEqual([HEADER]);
    expect(await runExport(w.store, { role: "student" }, w.workshop.id, "questionnaire")).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  it("exports the new event keys (counts and kinds only)", () => {
    for (const key of ["author", "components", "answered", "number"]) {
      expect(EXPORTED_EVENT_KEYS).toContain(key);
    }
  });
});
