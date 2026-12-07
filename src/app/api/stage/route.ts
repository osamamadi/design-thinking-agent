// POST /api/stage: confirm / dismiss the companion's stage suggestion, or go back to an earlier
// stage (any member of the team). Refused with `workshop_closed` (409) once the admin closed the
// workshop (every action). Verifies the token and resolves the caller like /api/chat; the
// logic (and its research events) lives in src/lib/data/stage-actions.ts. POST route handlers are never cached.
import { authenticateRequest } from "@/lib/auth/request";
import { describe } from "@/lib/chat/turn";
import { runStageAction } from "@/lib/data/stage-actions";
import { isWorkshopClosedForMember } from "@/lib/data/workshops";
import { parseStageActionBody, STAGE_ERROR_STATUS } from "@/lib/stage/body";
import type { StageActionResult, StageErrorCode } from "@/lib/types";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

function json(result: StageActionResult): Response {
  return Response.json(result, {
    status: result.ok ? 200 : STAGE_ERROR_STATUS[result.code],
    headers: { "Cache-Control": "no-store" },
  });
}

const fail = (code: StageErrorCode) => json({ ok: false, code });

function log(message: string, details?: Record<string, unknown>) {
  console.error(`[api/stage] ${message}`, details ?? "");
}

export async function POST(request: Request): Promise<Response> {
  const auth = await authenticateRequest(request, log);
  if (!auth.ok) return fail(auth.code);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail("invalid_request");
  }
  const body = parseStageActionBody(raw);
  if (!body) return fail("invalid_request");

  try {
    if (await isWorkshopClosedForMember(auth.store, body.projectId, auth.caller.uid)) {
      return fail("workshop_closed");
    }
    const outcome = await runStageAction(auth.store, {
      uid: auth.caller.uid,
      body,
      now: Date.now(),
    });
    if (outcome.detail) log("action refused", { action: body.action, detail: outcome.detail });
    return json(outcome.result);
  } catch (error) {
    log("action failed", describe(error));
    return fail("unknown");
  }
}
