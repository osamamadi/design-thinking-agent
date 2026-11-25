// Client call to POST /api/stage (pure apart from the injected fetch). Never throws.
import { requestHeaders } from "@/lib/auth/view-as-client";
import type { StageActionBody, StageActionResult } from "@/lib/types";
import { isStageErrorCode } from "./body";
import { isStageId } from "./order";

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

function fromStatus(status: number): StageActionResult {
  if (status === 401) return { ok: false, code: "unauthorized" };
  if (status === 404) return { ok: false, code: "not_found" };
  if (status === 403) return { ok: false, code: "not_allowed" };
  if (status === 400) return { ok: false, code: "invalid_request" };
  return { ok: false, code: "unknown" };
}

export async function requestStageAction(
  body: StageActionBody,
  getToken: () => Promise<string | null>,
  fetchImpl: FetchLike = fetch,
): Promise<StageActionResult> {
  let token: string | null;
  try {
    token = await getToken();
  } catch {
    return { ok: false, code: "unauthorized" };
  }
  if (!token) return { ok: false, code: "unauthorized" };

  let response: Response;
  try {
    response = await fetchImpl("/api/stage", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...requestHeaders(token) },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return { ok: false, code: "network" };
  }

  try {
    const data = (await response.json()) as Record<string, unknown>;
    if (response.ok && data.ok === true && isStageId(data.stage)) {
      return { ok: true, stage: data.stage };
    }
    if (data.ok === false && isStageErrorCode(data.code)) return { ok: false, code: data.code };
  } catch {
    // not JSON
  }
  return fromStatus(response.status);
}
