// Phase 5 in the admin views, the research exports and the room auto-delete.
import { describe, expect, it } from "vitest";
import { emptyContent, QUALIFYING, saveInput } from "@/lib/brief/test-fixtures";
import { saveBrief } from "@/lib/data/briefs";
import { createMessageRepository } from "@/lib/data/messages";
import { paths } from "@/lib/data/paths";
import { createTeamMembership } from "@/lib/data/team-membership";
import type { BriefContent, Team } from "@/lib/types";
import { eventsCsv, messagesCsv, participantsCsv } from "./export";
import { loadWorkshopExport } from "./export-run";
import { createWorld } from "./test-world";
import { buildTeamDetail, buildWorkshopDetail } from "./views";

async function classroom() {
  const w = await createWorld();
  await w.addStudent("u1", "Dana Levi", 1);
  await w.addStudent("u2", "Omer Cohen", 2);
  await w.addStudent("u3", "Noa Bar", 3);
  const lions = await w.team("Lions", "u1", 10, ["u2"]);
  const tigers = await w.team("Tigers", "u3", 20);
  const save = (team: Team, content: BriefContent, uid = "u1") =>
    saveBrief(w.store, {
      ref: { projectId: team.projectId },
      uid,
      name: uid === "u1" ? "Dana Levi" : "Noa Bar",
      input: saveInput(content, null, { pasted: true, pastedLength: 30 }),
      now: 100,
    });
  return { w, lions, tigers, save };
}

describe("admin views", () => {
  it("the team view has the current brief; the table says which teams are based on real data", async () => {
    const { w, lions, tigers, save } = await classroom();
    const saved = await save(lions, QUALIFYING);
    if (!saved.ok) throw new Error(saved.code);
    expect((await buildTeamDetail(w.store, lions.id))?.brief).toEqual(saved.brief);
    expect((await buildTeamDetail(w.store, tigers.id))?.brief).toBeNull();

    const rows = (await buildWorkshopDetail(w.store, w.workshop.id))?.teams ?? [];
    const real = Object.fromEntries(rows.map((r) => [r.name, r.basedOnRealData]));
    expect(real).toEqual({ Lions: true, Tigers: false });

    // A brief with no real source is "not based on real data" too.
    await save(tigers, emptyContent({ customer: "מישהו", findings: "משהו" }), "u3");
    const after = (await buildWorkshopDetail(w.store, w.workshop.id))?.teams ?? [];
    expect(after.find((r) => r.name === "Tigers")?.basedOnRealData).toBe(false);
  });
});

describe("exports", () => {
  it("carry version ids and counts, never the brief text or the saver's name", async () => {
    const { w, lions, save } = await classroom();
    const secret = "סוד-של-הלקוח";
    const saved = await save(lions, { ...QUALIFYING, notes: `${secret} dana@x.com` });
    if (!saved.ok) throw new Error(saved.code);
    const ref = { projectId: lions.projectId };
    await createMessageRepository(w.store).upsertStudent(ref, {
      id: "m1",
      text: "שלום",
      now: 200,
      authorUid: "u1",
      authorName: "Dana Levi",
      briefVersionId: saved.brief.versionId,
    });

    const input = await loadWorkshopExport(w.store, w.workshop.id);
    const messages = messagesCsv(input);
    expect(messages.split("\r\n")[0]).toBe("team,participant,role,created_at,text,brief_version");
    expect(messages).toContain(`,שלום,${saved.brief.versionId}`);

    const events = eventsCsv(input);
    const briefRow = events.split("\r\n").find((row) => row.includes("brief_saved")) ?? "";
    expect(briefRow).toContain(`""briefVersionId"":""${saved.brief.versionId}""`);
    for (const key of ["versionNumber", "qualifies", "filledFields", "chars", "removedEmails"]) {
      expect(briefRow).toContain(`""${key}""`);
    }
    expect(briefRow).toContain(`""removedEmails"":1`);

    const all = [messages, events, participantsCsv(input)].join("\n");
    for (const text of [secret, QUALIFYING.findings, QUALIFYING.customer, "Dana", "dana@x.com"]) {
      expect(all).not.toContain(text);
    }
  });
});

describe("room auto-delete", () => {
  it("a room whose project has a saved brief is kept when the last member leaves", async () => {
    const { w, tigers, save } = await classroom();
    await save(tigers, emptyContent({ customer: "ספרייה" }), "u3");
    const left = await createTeamMembership(w.store).leave({
      workshopId: w.workshop.id,
      uid: "u3",
      now: 300,
    });
    expect(left).toMatchObject({ ok: true, deleted: false });
    expect(w.store.dump()[paths.team(tigers.id)]).toMatchObject({ memberIds: [] });
    expect(w.store.dump()[paths.brief({ projectId: tigers.projectId })]).toBeDefined();
  });

  it("a room with no messages and no brief is still deleted", async () => {
    const { w } = await classroom();
    const left = await createTeamMembership(w.store).leave({
      workshopId: w.workshop.id,
      uid: "u3",
      now: 300,
    });
    expect(left).toMatchObject({ ok: true, deleted: true });
  });
});
