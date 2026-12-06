// The export route's logic (server only, framework-free: tested on the memory store).
// Loads one workshop's teams, their messages/events and the members' user docs, then builds
// the requested CSV (src/lib/admin/export.ts). Admin only: everyone else gets not_found.
import type { Caller } from "@/lib/auth/session";
import { createEventRepository } from "@/lib/data/events";
import { createMessageRepository } from "@/lib/data/messages";
import type { DocStore } from "@/lib/data/store";
import { createTeamRepository } from "@/lib/data/teams";
import { createUserRepository } from "@/lib/data/users";
import { createWorkshopRepository } from "@/lib/data/workshops";
import type { AdminErrorCode, ExportFile, Workshop } from "@/lib/types";
import { canAccessAdmin } from "./access";
import { asciiSlug, withBom } from "./csv";
import {
  eventsCsv,
  messagesCsv,
  participantsCsv,
  type ExportUser,
  type WorkshopExportInput,
} from "./export";

export async function loadWorkshopExport(
  store: DocStore,
  workshopId: string,
): Promise<WorkshopExportInput> {
  const teams = await createTeamRepository(store).listForWorkshop(workshopId);
  const messages = createMessageRepository(store);
  const events = createEventRepository(store);
  const users = createUserRepository(store);

  const exportTeams = await Promise.all(
    teams.map(async (team) => {
      const ref = { projectId: team.projectId };
      const [teamMessages, teamEvents] = team.projectId
        ? await Promise.all([messages.listAll(ref), events.list(ref)])
        : [[], []];
      return { team, messages: teamMessages, events: teamEvents };
    }),
  );

  const uids = [...new Set(teams.flatMap((t) => t.memberIds))];
  const profiles = await Promise.all(uids.map((uid) => users.get(uid)));
  const exportUsers: ExportUser[] = uids.map((uid, i) => {
    const profile = profiles[i];
    return {
      uid,
      createdAt: profile?.createdAt ?? 0,
      researchConsent: profile?.researchConsent ?? null,
      displayName: profile?.displayName ?? "",
      email: profile?.email ?? "",
    };
  });
  return { users: exportUsers, teams: exportTeams };
}

/** `<workshop-slug>-<file>.csv`, ASCII only (Hebrew names fall back to the join code). */
export function exportFileName(workshop: Pick<Workshop, "name" | "joinCode">, file: ExportFile) {
  const fallback = `workshop-${asciiSlug(workshop.joinCode, "export")}`;
  return `${asciiSlug(workshop.name, fallback)}-${file}.csv`;
}

export type ExportRunResult =
  { ok: true; fileName: string; csv: string } | { ok: false; code: AdminErrorCode };

const BUILDERS: Record<ExportFile, (input: WorkshopExportInput) => string> = {
  messages: messagesCsv,
  events: eventsCsv,
  participants: participantsCsv,
  // STUB (Team Lead): track A replaces this with the real questionnaire export.
  questionnaire: () => "",
};

/** The CSV (with UTF-8 BOM) for an admin; not_found for everyone else and unknown workshops. */
export async function runExport(
  store: DocStore,
  caller: Pick<Caller, "role">,
  workshopId: string,
  file: ExportFile,
): Promise<ExportRunResult> {
  if (!canAccessAdmin(caller.role)) return { ok: false, code: "not_found" };
  const workshop = await createWorkshopRepository(store).get(workshopId);
  if (!workshop) return { ok: false, code: "not_found" };
  const input = await loadWorkshopExport(store, workshopId);
  return {
    ok: true,
    fileName: exportFileName(workshop, file),
    csv: withBom(BUILDERS[file](input)),
  };
}
