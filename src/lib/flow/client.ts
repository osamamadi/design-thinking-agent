// Client calls to the student-flow routes (pure apart from the injected fetch). Never throws:
// a network / parse failure becomes { ok: false, code: "unknown" }.
import { requestHeaders } from "@/lib/auth/view-as-client";
import type { FlowErrorCode, FlowResult, RoomSummary, TeamActionBody, UserRole } from "@/lib/types";
import { isFlowErrorCode } from "./body";

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;
export type GetToken = () => Promise<string | null>;

export type FlowPath = "/api/session" | "/api/consent" | "/api/workshop/join" | "/api/team";
export type FlowGetPath = "/api/rooms";

type Accept<T> = (data: Record<string, unknown>) => T | null;

function fromStatus(status: number): FlowErrorCode {
  if (status === 400) return "invalid_request";
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 429) return "too_many_attempts";
  return "unknown";
}

/** A whole number of seconds >= 0 from the body, else from the `Retry-After` header. */
function retryAfter(data: Record<string, unknown> | null, response: Response): number | undefined {
  const raw = data?.retryAfterSec ?? response.headers.get("retry-after");
  const value = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.ceil(value)
    : undefined;
}

function failure(code: FlowErrorCode, retryAfterSec: number | undefined): FlowResult<never> {
  return retryAfterSec === undefined ? { ok: false, code } : { ok: false, code, retryAfterSec };
}

async function sendFlow<T extends object>(
  path: string,
  init: { method: "GET" } | { method: "POST"; body: object },
  getToken: GetToken,
  accept: Accept<T>,
  fetchImpl: FetchLike,
): Promise<FlowResult<T>> {
  let token: string | null;
  try {
    token = await getToken();
  } catch {
    return { ok: false, code: "unauthorized" };
  }
  if (!token) return { ok: false, code: "unauthorized" };

  let response: Response;
  try {
    response = await fetchImpl(path, {
      method: init.method,
      headers:
        init.method === "POST"
          ? { "Content-Type": "application/json", ...requestHeaders(token) }
          : requestHeaders(token),
      body: init.method === "POST" ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
  } catch {
    return { ok: false, code: "unknown" };
  }

  let data: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = await response.json();
    if (typeof parsed === "object" && parsed !== null) data = parsed as Record<string, unknown>;
  } catch {
    // not JSON
  }
  if (data && response.ok && data.ok === true) {
    const fields = accept(data);
    if (fields) return { ok: true, ...fields };
  } else if (data && data.ok === false && isFlowErrorCode(data.code)) {
    return failure(
      data.code,
      data.code === "too_many_attempts" ? retryAfter(data, response) : undefined,
    );
  }
  if (response.ok) return { ok: false, code: "unknown" };
  const code = fromStatus(response.status);
  return failure(code, code === "too_many_attempts" ? retryAfter(data, response) : undefined);
}

/**
 * POSTs `body` with the ID token. `accept` checks the success payload (the fields of T) and
 * returns it, or null when the server answered something unexpected. A throttled answer keeps
 * `retryAfterSec`.
 */
export function postFlow<T extends object>(
  path: FlowPath,
  body: object,
  getToken: GetToken,
  accept: Accept<T>,
  fetchImpl: FetchLike = fetch,
): Promise<FlowResult<T>> {
  return sendFlow(path, { method: "POST", body }, getToken, accept, fetchImpl);
}

/** GETs a flow resource with the ID token (and the "view as" header), never cached. */
export function getFlow<T extends object>(
  path: FlowGetPath,
  getToken: GetToken,
  accept: Accept<T>,
  fetchImpl: FetchLike = fetch,
): Promise<FlowResult<T>> {
  return sendFlow(path, { method: "GET" }, getToken, accept, fetchImpl);
}

const isRole = (value: unknown): value is UserRole => value === "student" || value === "admin";

const str = (value: unknown): value is string => typeof value === "string" && value.length > 0;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function roomOf(value: unknown): RoomSummary | null {
  if (!isRecord(value) || !str(value.id) || typeof value.name !== "string") return null;
  const { firstNames, memberCount } = value;
  if (!Array.isArray(firstNames) || !firstNames.every((n) => typeof n === "string")) return null;
  if (typeof memberCount !== "number" || !Number.isInteger(memberCount) || memberCount < 0)
    return null;
  if (typeof value.open !== "boolean") return null;
  return {
    id: value.id,
    name: value.name,
    firstNames: firstNames as string[],
    memberCount,
    open: value.open,
  };
}

/** The POST /api/team bodies (typed against TeamActionBody, so they follow the contract). */
export const teamBody = {
  create: (name: string, password: string): TeamActionBody => ({
    action: "create",
    name,
    password,
  }),
  join: (teamId: string, password: string): TeamActionBody => ({
    action: "join",
    teamId,
    password,
  }),
  leave: (): TeamActionBody => ({ action: "leave" }),
  setPassword: (password: string): TeamActionBody => ({ action: "set_password", password }),
};

/** Success payload checks for each route. */
export const acceptFlow = {
  empty: (): object => ({}),
  /** POST /api/session: the effective role and the real one (exact values only). */
  session: (d: Record<string, unknown>) =>
    isRole(d.role) && isRole(d.realRole) ? { role: d.role, realRole: d.realRole } : null,
  workshop: (d: Record<string, unknown>) => {
    const w = d.workshop as Record<string, unknown> | null | undefined;
    return w && str(w.id) && typeof w.name === "string"
      ? { workshop: { id: w.id, name: w.name } }
      : null;
  },
  /**
   * POST /api/team (create / join / leave / set_password). `deleted` only comes with leave.
   * Only the known fields are kept (nothing else the server might add reaches the UI).
   */
  team: (d: Record<string, unknown>) => {
    if (!str(d.teamId) || !str(d.projectId)) return null;
    const base = { teamId: d.teamId, projectId: d.projectId };
    return typeof d.deleted === "boolean" ? { ...base, deleted: d.deleted } : base;
  },
  /**
   * GET /api/rooms: every row must be well-formed, including a boolean `open` (a bad row fails
   * the whole answer).
   */
  rooms: (d: Record<string, unknown>) => {
    if (!Array.isArray(d.rooms) || typeof d.updatedAt !== "number") return null;
    const rooms = d.rooms.map(roomOf);
    return rooms.every((r): r is RoomSummary => r !== null)
      ? { rooms, updatedAt: d.updatedAt }
      : null;
  },
};
