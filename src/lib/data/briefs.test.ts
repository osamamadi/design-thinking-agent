// Brief saves on the memory store: versioning, conflicts, evidence, events, access order.
import { describe, expect, it } from "vitest";
import { CONTACT_PLACEHOLDER } from "@/lib/brief/contacts";
import { briefLength } from "@/lib/brief/content";
import { emptyContent, QUALIFYING, saveInput } from "@/lib/brief/test-fixtures";
import type { BriefSaveInput } from "@/lib/types";
import { evidenceAfterSave, readBriefForMember, saveBrief } from "./briefs";
import { toProject, toProjectEvent } from "./convert";
import { toBrief } from "./convert-brief";
import { createMemoryStore } from "./memory-store";
import { paths } from "./paths";
import { newProjectDoc } from "./projects";

const ref = { projectId: "p1" };

function world(project: Record<string, unknown> = {}) {
  const store = createMemoryStore({
    [paths.project(ref)]: {
      ...newProjectDoc({
        teamId: "t1",
        workshopId: "w1",
        memberIds: ["u1", "u2"],
        title: "T",
        now: 1,
      }),
      ...project,
    },
  });
  const save = (input: BriefSaveInput, uid = "u1", now = 100) =>
    saveBrief(store, { ref, uid, name: uid === "u1" ? "Dana" : "Omer", input, now });
  const dump = () => store.dump();
  return {
    store,
    save,
    project: () => toProject("p1", dump()[paths.project(ref)]),
    current: () => toBrief(dump()[paths.brief(ref)] ?? null),
    versions: () => Object.keys(dump()).filter((p) => p.startsWith(`${paths.briefVersions(ref)}/`)),
    events: () =>
      Object.entries(dump())
        .filter(([p]) => p.startsWith(`${paths.events(ref)}/`))
        .flatMap(([p, d]) => toProjectEvent(p.split("/").pop() ?? "", d) ?? []),
  };
}

describe("saveBrief", () => {
  it("first save: version 1 with a server id, current doc, pointer, evidence and event in one go", async () => {
    const w = world();
    const result = await w.save(saveInput(QUALIFYING, null, { pasted: true, pastedLength: 9999 }));
    if (!result.ok) throw new Error(result.code);
    const { brief } = result;
    expect(brief).toMatchObject({
      ...QUALIFYING,
      versionNumber: 1,
      savedAt: 100,
      savedByUid: "u1",
    });
    expect(brief.versionId).toMatch(/^[A-Za-z0-9]{20}$/);
    expect(result.removed).toEqual({ emails: 0, phones: 0 });
    expect(w.current()).toEqual(brief);
    expect(w.versions()).toEqual([paths.briefVersion(ref, brief.versionId)]);
    expect(w.project().brief).toEqual({
      versionId: brief.versionId,
      versionNumber: 1,
      savedAt: 100,
      qualifies: true,
    });
    expect(w.project().evidence).toEqual({
      source: "interviews",
      recordedAt: 100,
      origin: "brief",
    });
    const [event] = w.events();
    expect(event).toMatchObject({ type: "brief_saved", at: 100, authorUid: "u1" });
    const chars = briefLength(QUALIFYING);
    expect(chars).toBeGreaterThan(50);
    expect(event.data).toEqual({
      briefVersionId: brief.versionId,
      versionNumber: 1,
      source: "interviews",
      qualifies: true,
      filledFields: 5,
      chars,
      pasted: true,
      pastedLength: chars, // capped at the brief's length
      removedEmails: 0,
      removedPhones: 0,
      stage: "empathy",
    });
    // No brief text and no saver name in the event.
    expect(JSON.stringify(event)).not.toMatch(/Dana|ספרייה|ספריית/);
  });

  it("every save is a new immutable version; the base must be the current version", async () => {
    const w = world();
    const first = await w.save(saveInput(emptyContent({ customer: "א" })));
    if (!first.ok) throw new Error("first");
    const second = await w.save(
      saveInput(emptyContent({ customer: "ב" }), first.brief.versionId),
      "u2",
      200,
    );
    if (!second.ok) throw new Error("second");
    expect(second.brief).toMatchObject({ versionNumber: 2, savedByName: "Omer", customer: "ב" });
    expect(w.versions()).toHaveLength(2);
    expect(toBrief(w.store.dump()[paths.briefVersion(ref, first.brief.versionId)])?.customer).toBe(
      "א",
    );

    // u1 still edits from version 1: refused with the teammate's version, nothing written.
    const stale = await w.save(saveInput(emptyContent({ customer: "ג" }), first.brief.versionId));
    expect(stale).toEqual({ ok: false, code: "conflict", current: second.brief });
    // A first-time form (base null) against an existing brief is a conflict too.
    expect(await w.save(saveInput(emptyContent({ customer: "ג" }), null))).toMatchObject({
      code: "conflict",
    });
    expect(w.versions()).toHaveLength(2);
    expect(w.events()).toHaveLength(2);

    // Saving again from the teammate's version works (a second conflict works the same way).
    const merged = await w.save(saveInput(emptyContent({ customer: "ג" }), second.brief.versionId));
    expect(merged).toMatchObject({ ok: true, brief: { versionNumber: 3 } });
  });

  it("the same content as the current version is ok and creates nothing, even with a stale base", async () => {
    const w = world();
    const first = await w.save(saveInput(QUALIFYING));
    if (!first.ok) throw new Error("first");
    const again = await w.save(
      saveInput({ ...QUALIFYING, customer: `  ${QUALIFYING.customer}\r\n` }, "old"),
    );
    expect(again).toEqual({ ok: true, brief: first.brief, removed: { emails: 0, phones: 0 } });
    expect(w.versions()).toHaveLength(1);
    expect(w.events()).toHaveLength(1);
  });

  it("stores the cleaned text and reports what was removed", async () => {
    const w = world();
    const result = await w.save(saveInput(emptyContent({ notes: "dana@x.com, 050-1234567" })));
    expect(result).toMatchObject({
      ok: true,
      brief: { notes: `${CONTACT_PLACEHOLDER}, ${CONTACT_PLACEHOLDER}` },
      removed: { emails: 1, phones: 1 },
    });
    expect(w.events()[0].data).toMatchObject({ removedEmails: 1, removedPhones: 1 });
    expect(JSON.stringify(w.store.dump())).not.toContain("dana@x.com");
  });

  it("checks shape problems before membership, membership before anything stored", async () => {
    const w = world();
    await w.save(saveInput(QUALIFYING));
    expect(await w.save(saveInput(emptyContent()), "stranger")).toEqual({
      ok: false,
      code: "empty",
    });
    const outsider = await w.save(saveInput(emptyContent({ customer: "x" }), "wrong"), "stranger");
    expect(outsider).toEqual({ ok: false, code: "forbidden" }); // not "conflict" with the brief
    const missing = await saveBrief(w.store, {
      ref: { projectId: "nope" },
      uid: "u1",
      name: "Dana",
      input: saveInput(QUALIFYING),
      now: 1,
    });
    expect(missing).toEqual({ ok: false, code: "not_found" });
  });

  it("readBriefForMember: members only, null before the first save", async () => {
    const w = world();
    expect(await readBriefForMember(w.store, ref, "u2")).toEqual({ ok: true, brief: null });
    await w.save(saveInput(QUALIFYING));
    expect(await readBriefForMember(w.store, ref, "u2")).toMatchObject({
      ok: true,
      brief: QUALIFYING,
    });
    expect(await readBriefForMember(w.store, ref, "x")).toEqual({ ok: false, code: "forbidden" });
    expect(await readBriefForMember(w.store, { projectId: "nope" }, "u1")).toEqual({
      ok: false,
      code: "not_found",
    });
  });
});

describe("evidence rules of a save", () => {
  const chat = { source: "observations" as const, recordedAt: 5, origin: "chat" as const };
  const brief = { source: "interviews" as const, recordedAt: 5, origin: "brief" as const };
  const notQualifying = emptyContent({ customer: "x", source: "interviews" });

  it("pure rules", () => {
    expect(evidenceAfterSave(null, QUALIFYING, 9)).toEqual({ ...brief, recordedAt: 9 });
    expect(evidenceAfterSave(brief, { ...QUALIFYING, source: "data" }, 9)).toEqual({
      source: "data",
      recordedAt: 9,
      origin: "brief",
    });
    expect(evidenceAfterSave(brief, notQualifying, 9)).toBeNull();
    expect(evidenceAfterSave(null, notQualifying, 9)).toBeUndefined();
    expect(evidenceAfterSave(chat, QUALIFYING, 9)).toBeUndefined();
    expect(evidenceAfterSave(chat, notQualifying, 9)).toBeUndefined();
    // Older records without origin are chat records.
    expect(evidenceAfterSave({ source: "data", recordedAt: 1 }, notQualifying, 9)).toBeUndefined();
  });

  it("a brief that stops qualifying clears brief evidence; chat evidence is never touched", async () => {
    const w = world();
    const first = await w.save(saveInput(QUALIFYING));
    if (!first.ok) throw new Error("first");
    await w.save(saveInput(notQualifying, first.brief.versionId), "u1", 300);
    expect(w.project().evidence).toBeNull();
    expect(w.project().brief?.qualifies).toBe(false);

    const withChat = world({ evidence: chat });
    await withChat.save(saveInput(QUALIFYING));
    expect(withChat.project().evidence).toEqual(chat);
  });
});
