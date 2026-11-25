import { describe, expect, it } from "vitest";
import type { Team } from "@/lib/types";
import { canAccessAdmin, parseExportFile } from "./access";
import { asciiSlug, csvCell, toCsv, UTF8_BOM } from "./csv";
import {
  assignPseudonyms,
  eventsCsv,
  messagesCsv,
  participantsCsv,
  sanitizeEventData,
  identifiersOf,
} from "./export";
import { exportFileName, loadWorkshopExport, runExport } from "./export-run";
import { createWorld, type World } from "./test-world";

const HEBREW = 'שלום, אני דנה "המתכננת"\nשורה שנייה';

/** Three students: u1 agreed, u2 declined, u3 never answered; two teams. */
async function classroom(): Promise<{ w: World; lions: Team; tigers: Team }> {
  const w = await createWorld("Design Thinking 2026");
  await w.addStudent("u1", "Dana Levi", 10, true);
  await w.addStudent("u2", "Omer Cohen", 20, false);
  await w.addStudent("u3", "Noa Bar", 30, null);
  const lions = await w.team("Lions", "u1", 100, ["u2"]);
  const tigers = await w.team("Tigers", "u3", 200);
  await w.say(lions, "m1", "u1", HEBREW, 1_000, "reply to Dana");
  await w.say(lions, "m2", "u2", "Omer writes", 2_000, "reply to Omer");
  await w.say(tigers, "m3", "u3", "Noa writes", 3_000, "reply to Noa");
  const ev = (
    type: "message_sent" | "transition_suggested",
    authorUid: string | null,
    at: number,
  ) => ({ type, at, authorUid, data: { stage: "empathy", to: "define" } }) as const;
  await w.event(lions, "e1", ev("message_sent", "u1", 1_000));
  await w.event(lions, "e2", ev("message_sent", "u2", 2_000));
  await w.event(lions, "e3", ev("transition_suggested", null, 2_001));
  await w.event(tigers, "e4", ev("message_sent", "u3", 3_000));
  await w.event(tigers, "e5", ev("transition_suggested", null, 3_001));
  return { w, lions, tigers };
}

const lines = (csv: string) => csv.replace(UTF8_BOM, "").trimEnd().split("\r\n");

describe("pseudonyms", () => {
  it("numbers every student and team of the workshop, regardless of consent", async () => {
    const { w, lions, tigers } = await classroom();
    const p = assignPseudonyms(await loadWorkshopExport(w.store, w.workshop.id));
    expect([...p.participant.entries()]).toEqual([
      ["u1", "P001"],
      ["u2", "P002"],
      ["u3", "P003"],
    ]);
    expect(p.team.get(lions.id)).toBe("T01");
    expect(p.team.get(tigers.id)).toBe("T02");
    expect([...p.agreed]).toEqual(["u1"]);
  });

  it("stays stable when consent flips", async () => {
    const { w } = await classroom();
    const before = assignPseudonyms(await loadWorkshopExport(w.store, w.workshop.id));
    await w.setConsent("u1", false);
    await w.setConsent("u3", true);
    const after = assignPseudonyms(await loadWorkshopExport(w.store, w.workshop.id));
    expect(after.participant).toEqual(before.participant);
    expect(after.team).toEqual(before.team);
    expect([...after.agreed]).toEqual(["u3"]);
    expect(lines(participantsCsv(await loadWorkshopExport(w.store, w.workshop.id)))[1]).toMatch(
      /^P003,T02,/,
    );
  });
});

describe("consent filter", () => {
  it("exports only agreed authors' messages and the replies to them", async () => {
    const { w } = await classroom();
    const csv = messagesCsv(await loadWorkshopExport(w.store, w.workshop.id));
    const rows = lines(csv);
    expect(rows[0]).toBe("team,participant,role,created_at,text");
    expect(rows).toHaveLength(1 + 2); // header + message (its newline stays inside the quotes) + reply
    expect(csv).toContain(
      `T01,P001,student,1970-01-01T00:00:01.000Z,"${HEBREW.replace(/"/g, '""')}"`,
    );
    expect(csv).toContain("T01,,companion,1970-01-01T00:00:01.001Z,reply to Dana");
    expect(csv).not.toMatch(/Omer|Noa/);
  });

  it("exports agreed authors' events and team events of teams with an agreed member", async () => {
    const { w } = await classroom();
    const rows = lines(eventsCsv(await loadWorkshopExport(w.store, w.workshop.id)));
    expect(rows).toEqual([
      "team,participant,type,at,data",
      'T01,P001,message_sent,1970-01-01T00:00:01.000Z,"{""stage"":""empathy"",""to"":""define""}"',
      'T01,,transition_suggested,1970-01-01T00:00:02.001Z,"{""stage"":""empathy"",""to"":""define""}"',
    ]);
  });

  it("lists only agreed participants with their team code and consent date", async () => {
    const { w, lions } = await classroom();
    expect(lines(participantsCsv(await loadWorkshopExport(w.store, w.workshop.id)))).toEqual([
      "participant,team,team_code,consent_date",
      `P001,T01,${lions.teamCode},2023-11-14`,
    ]);
  });
});

describe("no personal data", () => {
  it("never writes names, emails, uids or team names", async () => {
    const { w } = await classroom();
    await w.setConsent("u2", true);
    await w.setConsent("u3", true);
    const input = await loadWorkshopExport(w.store, w.workshop.id);
    const all = messagesCsv(input) + eventsCsv(input) + participantsCsv(input);
    for (const secret of [
      "Dana",
      "Levi",
      "Omer",
      "Noa",
      "school.example",
      "Lions",
      "Tigers",
      "u1",
      "u2",
      "u3",
    ]) {
      expect(
        all.replace(/reply to Dana|reply to Omer|reply to Noa|Omer writes|Noa writes/g, ""),
      ).not.toContain(secret);
    }
  });

  it("drops unknown keys and identifying values from event data", () => {
    const ids = identifiersOf({
      users: [
        {
          uid: "uidXYZ123",
          createdAt: 1,
          researchConsent: null,
          displayName: "Dana",
          email: "dana@x.io",
        },
      ],
      teams: [],
    });
    expect(
      sanitizeEventData(
        {
          stage: "define",
          authorUid: "uidXYZ123",
          kind: "uidXYZ123",
          to: "Dana",
          from: "dana@x.io",
          version: 2,
        },
        ids,
      ),
    ).toEqual({ stage: "define", version: 2 });
  });
});

describe("csv", () => {
  it("quotes, doubles quotes and guards against formulas", () => {
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("line\r\nbreak")).toBe('"line\r\nbreak"');
    for (const start of ["=", "+", "-", "@", "\t", "\r"]) {
      expect(csvCell(`${start}SUM(A1)`).replace(/^"/, "").startsWith(`'${start}`)).toBe(true);
    }
    expect(csvCell(null)).toBe("");
    expect(toCsv(["a", "b"], [[1, true]])).toBe("a,b\r\n1,true\r\n");
  });

  it("keeps Hebrew text intact through a round trip", () => {
    const cell = csvCell(HEBREW);
    expect(cell.slice(1, -1).replace(/""/g, '"')).toBe(HEBREW);
  });

  it("builds ASCII-only file names", () => {
    expect(asciiSlug("Design Thinking 2026!", "x")).toBe("design-thinking-2026");
    expect(exportFileName({ name: "סדנה א", joinCode: "ABC234" }, "events")).toBe(
      "workshop-abc234-events.csv",
    );
    expect(exportFileName({ name: "Spring", joinCode: "ABC234" }, "messages")).toBe(
      "spring-messages.csv",
    );
  });
});

describe("export access", () => {
  it("lets only admin export; staff and students get not_found", async () => {
    const { w } = await classroom();
    expect(await runExport(w.store, { role: "staff" }, w.workshop.id, "messages")).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await runExport(w.store, { role: "student" }, w.workshop.id, "events")).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(await runExport(w.store, { role: "admin" }, "nope", "events")).toEqual({
      ok: false,
      code: "not_found",
    });
    const ok = await runExport(w.store, { role: "admin" }, w.workshop.id, "participants");
    expect(ok.ok && ok.csv.startsWith(UTF8_BOM) && ok.fileName).toBe(
      "design-thinking-2026-participants.csv",
    );
  });

  it("gates roles by level", () => {
    expect(canAccessAdmin("admin", "manage")).toBe(true);
    expect(canAccessAdmin("admin", "read")).toBe(true);
    expect(canAccessAdmin("staff", "read")).toBe(true);
    expect(canAccessAdmin("staff", "manage")).toBe(false);
    expect(canAccessAdmin("student", "read")).toBe(false);
    expect(parseExportFile("events")).toBe("events");
    expect(parseExportFile("users")).toBeNull();
    expect(parseExportFile(null)).toBeNull();
  });
});
