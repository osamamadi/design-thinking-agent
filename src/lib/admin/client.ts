// Client calls to /api/admin/* (pure apart from the injected fetch). Never throws: no token ->
// unauthorized, network / parse failure -> unknown, HTTP 404 -> not_found (= render the 404 screen).
import { requestHeaders } from "@/lib/auth/view-as-client";
import type {
  AdminErrorCode,
  AdminResult,
  AdminTeamDetail,
  ExportFile,
  Message,
  ProjectEvent,
} from "@/lib/types";
import { adminErrorFromStatus, isAdminErrorCode } from "./access";

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;
export type GetToken = () => Promise<string | null>;

export const adminPaths = {
  workshops: () => "/api/admin/workshops",
  workshop: (id: string) => `/api/admin/workshops/${encodeURIComponent(id)}`,
  team: (id: string) => `/api/admin/teams/${encodeURIComponent(id)}`,
  /** The team view's later polls: only what is newer than `since` (epoch ms). */
  teamSince: (id: string, since: number) =>
    `${adminPaths.team(id)}?since=${Math.max(0, Math.floor(since))}`,
  /** POST { action: "remove", uid } | { action: "move", uid, toTeamId } */
  members: (teamId: string) => `${adminPaths.team(teamId)}/members`,
  /** POST { password }: sets / resets the room password (never readable afterwards). */
  password: (teamId: string) => `${adminPaths.team(teamId)}/password`,
  export: (workshopId: string, file: ExportFile) =>
    `${adminPaths.workshop(workshopId)}/export?file=${file}`,
};

type Sent = { ok: true; response: Response } | { ok: false; code: AdminErrorCode };

async function send(
  path: string,
  init: { method: "GET" | "POST" | "PATCH"; body?: object },
  getToken: GetToken,
  fetchImpl: FetchLike,
): Promise<Sent> {
  let token: string | null;
  try {
    token = await getToken();
  } catch {
    return { ok: false, code: "unauthorized" };
  }
  if (!token) return { ok: false, code: "unauthorized" };
  // The export download goes through here too (fetch + Blob), so it carries the view header.
  const headers: Record<string, string> = requestHeaders(token);
  if (init.body) headers["Content-Type"] = "application/json";
  try {
    const response = await fetchImpl(path, {
      method: init.method,
      headers,
      body: init.body ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
    return { ok: true, response };
  } catch {
    return { ok: false, code: "unknown" };
  }
}

/**
 * Sends the request with the ID token. `accept` checks the success payload (the fields of T) and
 * returns it, or null when the server answered something unexpected (-> unknown).
 */
export async function adminRequest<T extends object>(
  path: string,
  init: { method: "GET" | "POST" | "PATCH"; body?: object },
  getToken: GetToken,
  accept: (data: Record<string, unknown>) => T | null,
  fetchImpl: FetchLike = fetch,
): Promise<AdminResult<T>> {
  const sent = await send(path, init, getToken, fetchImpl);
  if (!sent.ok) return sent;
  const { response } = sent;
  try {
    const data = (await response.json()) as Record<string, unknown>;
    if (response.ok && data.ok === true) {
      const fields = accept(data);
      if (fields) return { ok: true, ...fields };
    } else if (!response.ok && data.ok === false && isAdminErrorCode(data.code)) {
      return { ok: false, code: data.code };
    }
  } catch {
    // not JSON
  }
  return { ok: false, code: response.ok ? "unknown" : adminErrorFromStatus(response.status) };
}

/** The file name from `Content-Disposition: attachment; filename="..."`, else the fallback. */
export function fileNameFrom(header: string | null, fallback: string): string {
  const match = header?.match(/filename="([^"]+)"/);
  return match?.[1] ?? fallback;
}

export type DownloadResult =
  { ok: true; blob: Blob; fileName: string } | { ok: false; code: AdminErrorCode };

/** GETs the export CSV as a Blob (the hook turns it into a download). */
export async function fetchExport(
  workshopId: string,
  file: ExportFile,
  getToken: GetToken,
  fetchImpl: FetchLike = fetch,
): Promise<DownloadResult> {
  const sent = await send(
    adminPaths.export(workshopId, file),
    { method: "GET" },
    getToken,
    fetchImpl,
  );
  if (!sent.ok) return sent;
  const { response } = sent;
  if (!response.ok) {
    try {
      const data = (await response.json()) as Record<string, unknown>;
      if (isAdminErrorCode(data.code)) return { ok: false, code: data.code };
    } catch {
      // not JSON
    }
    return { ok: false, code: adminErrorFromStatus(response.status) };
  }
  try {
    const blob = await response.blob();
    const fileName = fileNameFrom(response.headers.get("content-disposition"), `${file}.csv`);
    return { ok: true, blob, fileName };
  } catch {
    return { ok: false, code: "unknown" };
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Light shape checks of the success payloads (the server is trusted; this catches HTML/proxy answers). */
export const acceptAdmin = {
  empty: (): object => ({}),
  workshops: <W>(d: Record<string, unknown>) =>
    Array.isArray(d.workshops) ? { workshops: d.workshops as W[] } : null,
  workshop: <W>(d: Record<string, unknown>) =>
    isRecord(d.workshop) && typeof d.workshop.id === "string"
      ? { workshop: d.workshop as W }
      : null,
  workshopDetail: <D>(d: Record<string, unknown>) =>
    isRecord(d.workshop) && Array.isArray(d.teams) ? (strip(d) as D) : null,
  /** Admin move / remove: whether the source room was auto-deleted. */
  deleted: (d: Record<string, unknown>) =>
    typeof d.deleted === "boolean" ? { deleted: d.deleted } : null,
  teamDetail: <D>(d: Record<string, unknown>) =>
    isRecord(d.team) && isRecord(d.project) && Array.isArray(d.messages) && Array.isArray(d.events)
      ? (strip(d) as D)
      : null,
};

/** The payload without the `ok` flag. */
function strip(d: Record<string, unknown>): Record<string, unknown> {
  const { ok: _ok, ...rest } = d;
  void _ok;
  return rest;
}

/** The newest message or event time the client has (the next poll's `since`), 0 = none. */
export function newestTime(detail: Pick<AdminTeamDetail, "messages" | "events">): number {
  let newest = 0;
  for (const m of detail.messages) newest = Math.max(newest, m.createdAt);
  for (const e of detail.events) newest = Math.max(newest, e.at);
  return newest;
}

function mergeById<T extends { id: string }>(
  previous: T[],
  incoming: T[],
  time: (item: T) => number,
): T[] {
  const byId = new Map(previous.map((item) => [item.id, item]));
  for (const item of incoming) byId.set(item.id, item); // the newer copy wins
  return [...byId.values()].sort((a, b) => time(a) - time(b) || a.id.localeCompare(b.id));
}

/**
 * An incremental team view merged into the one already shown: messages and events de-duplicated
 * by id (the server re-sends an overlap), oldest first; team, project and brief from the newer
 * answer; the message count is the merged list's length (exact, an unanswered message included).
 */
export function mergeTeamDetail(previous: AdminTeamDetail, incoming: AdminTeamDetail): AdminTeamDetail {
  const messages = mergeById<Message>(previous.messages, incoming.messages, (m) => m.createdAt);
  const events = mergeById<ProjectEvent>(previous.events, incoming.events, (e) => e.at);
  return {
    ...incoming,
    project: { ...incoming.project, messageCount: messages.length },
    messages,
    events,
  };
}
