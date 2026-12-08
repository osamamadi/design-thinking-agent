"use client";

import { useEffect, useMemo, useState } from "react";
import type { Brief, BriefContent, BriefSaveInput, BriefSaveResult, LoadStatus } from "@/lib/types";
import { TeamView } from "@/components/admin/TeamView";
import { TeamsTable } from "@/components/admin/TeamsTable";
import { BriefPage } from "@/components/brief/BriefPage";
import { BriefPanelSection } from "@/components/brief/BriefPanelSection";
import { briefQualifies } from "@/components/brief/draft";
import { draftKey, writeDraft } from "@/components/brief/draft-storage";
import { teamDetail, workshopDetail } from "../admin/mocks";
import { ME } from "../flow/mocks";
import type { Scenario } from "./BriefLab";
import {
  CLEANED_NOTES,
  FILLED,
  LONG_CUSTOMER,
  LONG_NAME,
  TEAMMATE,
  MY_EDITS,
  OVER_LIMIT_FINDINGS,
  SAVED_AT,
  WITH_CONTACTS,
  mockBrief,
  teammateVersion,
} from "./mocks";

const DEV_PROJECT = "dev-brief-project";
const AUTO_SAVE: ReadonlySet<Scenario> = new Set(["saving", "saveError", "conflict", "removed"]);

function startBrief(scenario: Scenario, long: boolean): Brief | null {
  if (scenario === "none") return null;
  return mockBrief(3, {}, long ? { ...FILLED, customer: LONG_CUSTOMER } : FILLED);
}

function startDraft(scenario: Scenario): Partial<BriefContent> | undefined {
  if (scenario === "overLimit") return { findings: OVER_LIMIT_FINDINGS };
  if (scenario === "conflict" || scenario === "teammate") return MY_EDITS;
  if (scenario === "removed") return WITH_CONTACTS;
  if (scenario === "saving" || scenario === "saveError")
    return { notes: `${FILLED.notes} עוד הערה.` };
  return undefined;
}

/** The /brief page with a fake save. Save scenarios press Save by themselves after mount. */
export function BriefFormDemo({ scenario, long }: { scenario: Scenario; long: boolean }) {
  const [brief, setBrief] = useState<Brief | null>(() => startBrief(scenario, long));
  const draft = useMemo(() => startDraft(scenario), [scenario]);
  // "restored": a draft left in this tab's storage against an older version (v2), so the merge
  // runs. The form mounts only after storage is written (client only, so no hydration mismatch).
  const restored = scenario === "restored";
  const [stored, setStored] = useState(!restored);
  useEffect(() => {
    if (!restored) return;
    const older = { ...FILLED, customer: "הספרייה העירונית.", findings: "ציטוט ישן." };
    writeDraft(draftKey(DEV_PROJECT, ME), {
      draft: { ...older, ...MY_EDITS },
      base: older,
      baseVersionId: "v2-mock",
    });
    const t = window.setTimeout(() => setStored(true), 0);
    return () => window.clearTimeout(t);
  }, [restored]);

  // "A teammate saved while the form is open": a newer version arrives through the hook.
  useEffect(() => {
    if (scenario !== "teammate") return;
    const t = window.setTimeout(() => setBrief((b) => (b ? teammateVersion(b, long) : b)), 1200);
    return () => window.clearTimeout(t);
  }, [scenario, long]);

  useEffect(() => {
    if (!AUTO_SAVE.has(scenario)) return;
    const t = window.setTimeout(() => {
      document.querySelector<HTMLButtonElement>("form button[type=submit]")?.click();
    }, 500);
    return () => window.clearTimeout(t);
  }, [scenario]);

  const save = async (input: BriefSaveInput): Promise<BriefSaveResult> => {
    await new Promise((r) => window.setTimeout(r, 700));
    if (scenario === "saving") return new Promise(() => {}); // never answers
    if (scenario === "saveError") return { ok: false, code: "network" };
    // One conflict: the teammate's version (not ours) is accepted as the base on the second try.
    if (scenario === "conflict" && brief?.savedByUid === ME) {
      const current = teammateVersion(brief, long);
      setBrief(current);
      return { ok: false, code: "conflict", current };
    }
    const removedAny = scenario === "removed";
    const content = removedAny ? { ...input.content, notes: CLEANED_NOTES } : input.content;
    const saved = mockBrief(
      (brief?.versionNumber ?? 0) + 1,
      { savedAt: SAVED_AT + 900_000, savedByUid: ME },
      content,
    );
    setBrief(saved);
    return {
      ok: true,
      brief: saved,
      removed: { emails: removedAny ? 1 : 0, phones: removedAny ? 2 : 0 },
    };
  };

  const status: LoadStatus =
    scenario === "loading" || !stored ? "loading" : scenario === "loadError" ? "error" : "ready";
  return (
    <BriefPage
      status={status}
      projectId={restored ? DEV_PROJECT : undefined}
      brief={brief}
      based={briefQualifies(brief)}
      myUid={ME}
      onSave={save}
      onRetry={() => {}}
      initialDraft={draft}
    />
  );
}

/** The section at the top of "our work", in a 20rem column like the side panel. */
export function BriefPanelDemo({ scenario, long }: { scenario: Scenario; long: boolean }) {
  const brief =
    scenario === "none"
      ? null
      : mockBrief(
          3,
          long ? { savedByUid: TEAMMATE.uid, savedByName: LONG_NAME } : {},
          long ? { ...FILLED, customer: LONG_CUSTOMER, findings: OVER_LIMIT_FINDINGS } : FILLED,
        );
  const status = scenario === "loading" ? "loading" : scenario === "loadError" ? "error" : "ready";
  return (
    <div className="flex justify-center p-4">
      <div className="w-full max-w-[20rem] rounded-lg border border-line bg-surface px-4 py-5">
        <BriefPanelSection
          status={status}
          brief={brief}
          based={briefQualifies(brief)}
          onRetry={() => {}}
          editHref="/brief"
          myUid={ME}
          compact
        />
      </div>
    </div>
  );
}

/** The admin team view on its "work" tab, with the brief (or none). */
export function BriefAdminDemo({ scenario, long }: { scenario: Scenario; long: boolean }) {
  const status: LoadStatus =
    scenario === "loading" ? "loading" : scenario === "loadError" ? "error" : "ready";
  const brief = scenario === "none" ? null : startBrief(scenario, long);
  return (
    <TeamView
      initialTab="work"
      status={status}
      error={null}
      data={status === "ready" ? { ...teamDetail(long, false), brief } : null}
      refreshing={{ updatedAt: SAVED_AT, refreshing: false, onRefresh: () => {} }}
      onRetry={() => {}}
    />
  );
}

/** The workshop's teams table with the "source of information" column. */
export function BriefTableDemo() {
  const teams = useMemo(() => workshopDetail(false, false).teams, []);
  return (
    <div className="mx-auto max-w-6xl p-4">
      <TeamsTable teams={teams} />
    </div>
  );
}
