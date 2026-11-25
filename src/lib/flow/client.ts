// Client calls to the student-flow routes (pure apart from the injected fetch). Never throws:
// a network / parse failure becomes { ok: false, code: "unknown" }.
import { requestHeaders } from "@/lib/auth/view-as-client";
import type { FlowErrorCode, FlowResult, UserRole } from "@/lib/types";
import { isFlowErrorCode } from "./body";

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;
export type GetToken = () => Promise<string | null>;

export type FlowPath = "/api/session" | "/api/consent" | "/api/workshop/join" | "/api/team";

function fromStatus(status: number): FlowErrorCode {
  if (status === 400) return "invalid_request";
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  return "unknown";
}

/**
 * POSTs `body` with the ID token. `accept` checks the success payload (the fields of T) and
 * returns it, or null when the server answered something unexpected.
 */
export async function postFlow<T extends object>(
  path: FlowPath,
  body: object,
  getToken: GetToken,
  accept: (data: Record<string, unknown>) => T | null,
  fetchImpl: FetchLike = fetch,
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
      method: "POST",
      headers: { "Content-Type": "application/json", ...requestHeaders(token) },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return { ok: false, code: "unknown" };
  }

  try {
    const data = (await response.json()) as Record<string, unknown>;
    if (response.ok && data.ok === true) {
      const fields = accept(data);
      if (fields) return { ok: true, ...fields };
    } else if (data.ok === false && isFlowErrorCode(data.code)) {
      return { ok: false, code: data.code };
    }
  } catch {
    // not JSON
  }
  return { ok: false, code: response.ok ? "unknown" : fromStatus(response.status) };
}

const isRole = (value: unknown): value is UserRole =>
  value === "student" || value === "staff" || value === "admin";

const str = (value: unknown): value is string => typeof value === "string" && value.length > 0;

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
  team: (d: Record<string, unknown>) =>
    str(d.teamId) && str(d.projectId) ? { teamId: d.teamId, projectId: d.projectId } : null,
};
