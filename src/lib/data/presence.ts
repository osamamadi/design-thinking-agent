// Welcome back, server side (docs/simplify-contract.md Track B 8). `memberSeen/{teamId}_{uid}`
// = { lastSeenAt } is server-only: firestore.rules has no rule for it, so every client is denied.
// POST /api/presence reads the caller's previous visit, writes `now` at most once a minute, and
// lists what changed in the project since then from its events (counts and kinds, never text).
import type { Caller } from "@/lib/auth/session";
import type { ArtifactType, PresenceResult, SinceItem, Team } from "@/lib/types";
import { STAGES } from "@/lib/types";
import { toMillis, toProjectEvent } from "./convert";
import { paths } from "./paths";
import type { DocStore } from "./store";
import { createTeamRepository } from "./teams";

/**
 * The workshop every student is in (docs/simplify-contract.md Track A 1).
 * TODO(merge): use DEFAULT_WORKSHOP_ID from src/lib/data/workshops.ts (Track A) once merged.
 */
export const PRESENCE_WORKSHOP_ID = "default";

/** `lastSeenAt` is rewritten at most this often (the client polls every 5 minutes). */
export const SEEN_WRITE_GAP_MS = 60_000;
export const MAX_SINCE_ITEMS = 3;

export const memberSeenPath = (teamId: string, uid: string) => `memberSeen/${teamId}_${uid}`;

const ARTIFACT_TYPES = new Set<string>([
  "persona",
  "problem",
  "values",
  "ideas",
  "ratings",
  "chosenIdea",
  "prototypePlan",
  "wireframes",
  "simulations",
  "testQuestions",
  "testFeedback",
  "changeDecisions",
] satisfies ArtifactType[]);

const isStage = (v: unknown) => typeof v === "string" && (STAGES as readonly string[]).includes(v);

/** The caller's team in the default workshop (a leftover room elsewhere is never picked). */
export async function presenceTeam(store: DocStore, uid: string): Promise<Team | null> {
  const teams = await createTeamRepository(store).listForUser(uid);
  return (
    teams.find((t) => t.workshopId === PRESENCE_WORKSHOP_ID && t.memberIds.includes(uid)) ?? null
  );
}

/** What happened since `after` (exclusive), newest first, at most MAX_SINCE_ITEMS. */
export async function sinceItems(
  store: DocStore,
  projectId: string,
  after: number,
): Promise<SinceItem[]> {
  const rows = await store.list(paths.events({ projectId }), {
    where: [{ field: "at", op: ">=", value: after + 1 }],
  });
  const events = rows
    .flatMap((row) => {
      const event = toProjectEvent(row.id, row.data);
      return event ? [event] : [];
    })
    .filter((e) => e.at > after)
    .sort((a, b) => b.at - a.at || b.id.localeCompare(a.id));
  const items: SinceItem[] = [];
  const byType = new Map<string, SinceItem>();
  for (const e of events) {
    if (e.type === "stage_transition" && isStage(e.data.to)) {
      if (items.length < MAX_SINCE_ITEMS) {
        items.push({ kind: "stage", stage: e.data.to as SinceItem["stage"] });
      }
    } else if (e.type === "artifact_saved") {
      const type = typeof e.data.type === "string" ? e.data.type : "persona";
      if (!ARTIFACT_TYPES.has(type)) continue;
      const known = byType.get(type);
      if (known) known.count = (known.count ?? 1) + 1;
      else if (items.length < MAX_SINCE_ITEMS) {
        const item: SinceItem = { kind: "artifact", type: type as ArtifactType, count: 1 };
        byType.set(type, item);
        items.push(item);
      }
    }
  }
  return items;
}

/** POST /api/presence for `caller` at `now`. */
export async function recordPresence(
  store: DocStore,
  caller: Pick<Caller, "uid" | "role">,
  now: number,
): Promise<PresenceResult> {
  if (caller.role !== "student") return { ok: false, code: "forbidden" };
  const team = await presenceTeam(store, caller.uid);
  if (!team || !team.projectId) return { ok: false, code: "no_team" };
  const path = memberSeenPath(team.id, caller.uid);
  const previousSeenAt = await store.transaction(async (tx) => {
    const data = await tx.get(path);
    const previous = toMillis(data?.lastSeenAt) || null;
    if (previous === null || now - previous > SEEN_WRITE_GAP_MS) {
      tx.set(path, { lastSeenAt: now, teamId: team.id, uid: caller.uid });
    }
    return previous;
  });
  const since =
    previousSeenAt === null ? [] : await sinceItems(store, team.projectId, previousSeenAt);
  return { ok: true, previousSeenAt, since };
}
