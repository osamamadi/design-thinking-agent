// POST /api/wireframe request body, status codes and the client call (pure apart from the injected
// fetch; shared by the route and the hook). The client call never throws.
import { requestHeaders } from "@/lib/auth/view-as-client";
import { isValidId } from "@/lib/ids";
import type {
  WireframeErrorCode,
  WireframeSaveBody,
  WireframeSaveResult,
  WireframeVersion,
} from "@/lib/types";
import { validateWireframe } from "./schema";
import type { WireframeSpec } from "./types";

/** Body cap in bytes: a full legal spec is far below the validator's 64,000-character limit. */
export const WIREFRAME_MAX_BODY_BYTES = 200_000;

export const WIREFRAME_ERROR_STATUS: Record<WireframeErrorCode, number> = {
  invalid_request: 400,
  invalid_spec: 400,
  unauthorized: 401,
  forbidden: 403,
  not_allowed: 403,
  not_found: 404,
  workshop_closed: 409,
  conflict: 409,
  limit: 409,
  unknown: 500,
};

export const isWireframeErrorCode = (value: unknown): value is WireframeErrorCode =>
  typeof value === "string" && Object.hasOwn(WIREFRAME_ERROR_STATUS, value);

const WIREFRAME_ID = /^w\d{1,4}$/u;

/** The body with a valid project id and base id; `spec` is left for the validator. */
export function parseWireframeSaveBody(
  value: unknown,
): (Omit<WireframeSaveBody, "spec"> & { spec: unknown }) | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (!isValidId(v.projectId)) return null;
  const base = v.baseWireframeId;
  if (base !== null && !(typeof base === "string" && WIREFRAME_ID.test(base))) return null;
  if (!("spec" in v)) return null;
  return { projectId: v.projectId, baseWireframeId: base, spec: v.spec };
}

/** A version from the server, checked (its spec is re-validated); null when malformed. */
export function toWireframeVersion(value: unknown): WireframeVersion | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== "string" || typeof v.number !== "number") return null;
  if (v.author !== "team" && v.author !== "companion") return null;
  if (typeof v.changeNote !== "string" || typeof v.createdAt !== "number") return null;
  const spec = validateWireframe(v.spec);
  if (!spec.ok) return null;
  const out: WireframeVersion = {
    id: v.id,
    number: v.number,
    spec: spec.spec,
    author: v.author,
    changeNote: v.changeNote,
    createdAt: v.createdAt,
  };
  if (typeof v.authorName === "string" && v.authorName) out.authorName = v.authorName;
  return out;
}

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

function fromStatus(status: number): WireframeSaveResult {
  if (status === 401) return { ok: false, code: "unauthorized" };
  if (status === 403) return { ok: false, code: "forbidden" };
  if (status === 404) return { ok: false, code: "not_found" };
  if (status === 400) return { ok: false, code: "invalid_request" };
  return { ok: false, code: "unknown" };
}

export async function postWireframe(
  body: { projectId: string; baseWireframeId: string | null; spec: WireframeSpec },
  getToken: () => Promise<string | null>,
  fetchImpl: FetchLike = fetch,
): Promise<WireframeSaveResult> {
  let token: string | null;
  try {
    token = await getToken();
  } catch {
    return { ok: false, code: "unauthorized" };
  }
  if (!token) return { ok: false, code: "unauthorized" };
  let response: Response;
  try {
    response = await fetchImpl("/api/wireframe", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...requestHeaders(token) },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    // Network failure: the contract's code set has no "network"; the UI treats it as unknown.
    return { ok: false, code: "unknown" };
  }
  try {
    const data = (await response.json()) as Record<string, unknown>;
    if (response.ok && data.ok === true) {
      const wireframe = toWireframeVersion(data.wireframe);
      if (wireframe) return { ok: true, wireframe };
    }
    if (data.ok === false && isWireframeErrorCode(data.code)) {
      const latest = toWireframeVersion(data.latest);
      return latest ? { ok: false, code: data.code, latest } : { ok: false, code: data.code };
    }
  } catch {
    // not JSON
  }
  return fromStatus(response.status);
}
