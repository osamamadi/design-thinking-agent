// Client calls to /api/brief (pure apart from the injected fetch). Never throw: a network failure
// is `network`, anything unreadable is mapped from the HTTP status.
import { requestHeaders } from "@/lib/auth/view-as-client";
import {
  BRIEF_FIELDS,
  type Brief,
  type BriefErrorCode,
  type BriefGetResult,
  type BriefSaveInput,
  type BriefSaveResult,
} from "@/lib/types";
import { isBriefSource } from "./content";

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;
export type GetToken = () => Promise<string | null>;

const ERROR_CODES: readonly BriefErrorCode[] = [
  "unauthorized",
  "forbidden",
  "not_found",
  "invalid_request",
  "empty",
  "too_long",
  "workshop_closed",
  "network",
  "unknown",
];

export const BRIEF_ERROR_STATUS: Record<BriefErrorCode | "conflict", number> = {
  invalid_request: 400,
  empty: 400,
  too_long: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  workshop_closed: 409,
  network: 502,
  unknown: 500,
};

const isErrorCode = (value: unknown): value is BriefErrorCode =>
  (ERROR_CODES as readonly unknown[]).includes(value);

function fromStatus(status: number): BriefErrorCode {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 400) return "invalid_request";
  return "unknown";
}

/** A Brief from JSON, or null when it does not have the contract shape. */
export function parseBrief(value: unknown): Brief | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.versionId !== "string" || !isBriefSource(v.source)) return null;
  if (typeof v.versionNumber !== "number" || typeof v.savedAt !== "number") return null;
  if (typeof v.savedByUid !== "string" || typeof v.savedByName !== "string") return null;
  if (BRIEF_FIELDS.some((field) => typeof v[field] !== "string")) return null;
  return v as unknown as Brief;
}

const removedOf = (value: unknown) => {
  const v = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  const count = (n: unknown) => (typeof n === "number" && n > 0 ? Math.floor(n) : 0);
  return { emails: count(v.emails), phones: count(v.phones) };
};

async function send(
  url: string,
  init: RequestInit,
  getToken: GetToken,
  fetchImpl: FetchLike,
): Promise<{ status: number; data: Record<string, unknown> | null } | BriefErrorCode> {
  let token: string | null;
  try {
    token = await getToken();
  } catch {
    return "unauthorized";
  }
  if (!token) return "unauthorized";
  let response: Response;
  try {
    response = await fetchImpl(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...requestHeaders(token) },
      cache: "no-store",
    });
  } catch {
    return "network";
  }
  try {
    return { status: response.status, data: (await response.json()) as Record<string, unknown> };
  } catch {
    return { status: response.status, data: null };
  }
}

export async function fetchBrief(
  projectId: string,
  getToken: GetToken,
  fetchImpl: FetchLike = fetch,
): Promise<BriefGetResult> {
  const url = `/api/brief?projectId=${encodeURIComponent(projectId)}`;
  const sent = await send(url, { method: "GET" }, getToken, fetchImpl);
  if (typeof sent === "string") return { ok: false, code: sent };
  const { status, data } = sent;
  if (status === 200 && data?.ok === true) {
    if (data.brief === null) return { ok: true, brief: null };
    const brief = parseBrief(data.brief);
    if (brief) return { ok: true, brief };
  }
  if (data?.ok === false && isErrorCode(data.code)) return { ok: false, code: data.code };
  return { ok: false, code: status === 200 ? "unknown" : fromStatus(status) };
}

export async function postBrief(
  projectId: string,
  input: BriefSaveInput,
  getToken: GetToken,
  fetchImpl: FetchLike = fetch,
): Promise<BriefSaveResult> {
  const body = JSON.stringify({
    projectId,
    baseVersionId: input.baseVersionId,
    content: input.content,
    pasted: input.pasted,
    pastedLength: input.pastedLength,
  });
  const sent = await send("/api/brief", { method: "POST", body }, getToken, fetchImpl);
  if (typeof sent === "string") return { ok: false, code: sent };
  const { status, data } = sent;
  if (status === 200 && data?.ok === true) {
    const brief = parseBrief(data.brief);
    if (brief) return { ok: true, brief, removed: removedOf(data.removed) };
  }
  if (status === 409 && data?.code === "conflict") {
    const current = parseBrief(data.current);
    if (current) return { ok: false, code: "conflict", current };
  }
  if (data?.ok === false && isErrorCode(data.code)) return { ok: false, code: data.code };
  return { ok: false, code: status === 200 ? "unknown" : fromStatus(status) };
}
