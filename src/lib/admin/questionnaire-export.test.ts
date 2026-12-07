// The questionnaire export file (docs/must-list-contract.md A3): consenting students only, the
// same pseudonyms as the other files, one row per answered item, never names, emails or uids.
import { describe, expect, it } from "vitest";
import { createUserRepository } from "@/lib/data/users";
import { QUESTIONNAIRE } from "@/lib/questionnaire/items";
import { submitQuestionnaire } from "@/lib/questionnaire/server";
import { UTF8_BOM } from "./csv";
import { EXPORTED_EVENT_KEYS, messagesCsv, QUESTIONNAIRE_HEADER } from "./export";
import { loadWorkshopExport, runExport } from "./export-run";
import { createWorld } from "./test-world";

const [A, B, C] = QUESTIONNAIRE.items.map((item) => item.id);
const lines = (csv: string) => csv.replace(UTF8_BOM, "").trimEnd().split("\r\n");

/** u1 agreed, u2 declined, u3 agreed; Lions = u1 + u2, Tigers = u3. Everyone answered. */
async function classroom() {
  const w = await createWorld("Design Thinking 2026");
  await w.addStudent("u1", "Dana Levi", 10, true);
  await w.addStudent("u2", "Omer Cohen", 20, false);
  await w.addStudent("u3", "Noa Bar", 30, true);
  const lions = await w.team("Lions", "u1", 100, ["u2"]);
  const tigers = await w.team("Tigers", "u3", 200);
  const users = createUserRepository(w.store);
  for (const uid of ["u1", "u2", "u3"]) {
    await users.setActiveWorkshop(uid, { id: w.workshop.id, name: w.workshop.name });
  }
  await w.say(lions, "m1", "u1", "Dana writes", 1_000, "reply");
  await w.say(tigers, "m3", "u3", "Noa writes", 3_000, "reply");
  const submit = (uid: string, answers: Record<string, "agree" | "disagree">, at: number) =>
    submitQuestionnaire(w.store, { uid, role: "student" }, { answers }, at);
  // Answered in reverse item order: the file still lists items in the questionnaire's order.
  await submit("u1", { [C]: "agree", [A]: "disagree" }, 5_000);
  await submit("u2", { [A]: "agree", [B]: "agree" }, 6_000);
  await submit("u3", { [B]: "disagree" }, 7_000);
  return { w, lions, tigers };
}

const exportOf = async (w: Awaited<ReturnType<typeof classroom>>["w"]) => {
  const result = await runExport(w.store, { role: "admin" }, w.workshop.id, "questionnaire");
  if (!result.ok) throw new Error(result.code);
  return result;
};

describe("questionnaire export", () => {
  it("one row per answered item of each consenting student, items in order", async () => {
    const { w } = await classroom();
    const result = await exportOf(w);
    expect(result.fileName).toBe("design-thinking-2026-questionnaire.csv");
    expect(result.csv.startsWith(UTF8_BOM)).toBe(true);
    expect(lines(result.csv)).toEqual([
      QUESTIONNAIRE_HEADER.join(","),
      `T01,P001,${A},disagree,1970-01-01T00:00:05.000Z`,
      `T01,P001,${C},agree,1970-01-01T00:00:05.000Z`,
      `T02,P003,${B},disagree,1970-01-01T00:00:07.000Z`,
    ]);
  });

  it("a non-consenting student's answers never appear", async () => {
    const { w } = await classroom();
    const csv = (await exportOf(w)).csv;
    expect(csv).not.toContain("P002");
    expect(csv).not.toContain("06.000Z");
    // Withdrawing consent removes a student from the file; agreeing adds them.
    await w.setConsent("u1", false);
    await w.setConsent("u2", true);
    const rows = lines((await exportOf(w)).csv);
    expect(rows.some((r) => r.includes("P001"))).toBe(false);
    expect(rows.filter((r) => r.includes("T01,P002,")).length).toBe(2);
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
    for (const secret of ["Dana", "Omer", "Noa", "school.example", "Lions", "Tigers", "u1", "u3"]) {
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
    expect(ok.ok && lines(ok.csv)).toEqual([QUESTIONNAIRE_HEADER.join(",")]);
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
