// POST /api/stage: confirm / dismiss the companion's stage suggestion, or go back to an earlier
// stage (docs/phase-2-contract.md). Verifies the Firebase ID token like /api/chat; the logic
// lives in src/lib/data/stage-actions.ts. POST route handlers are never cached.
import { describe } from "@/lib/chat/turn";
import { bearerToken } from "@/lib/chat/validate";
import { createAdminStore } from "@/lib/data/admin-store";
import { runStageAction } from "@/lib/data/stage-actions";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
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
  const token = bearerToken(request.headers.get("authorization"));
  if (!token) return fail("unauthorized");

  let uid: string;
  try {
    uid = (await getAdminAuth().verifyIdToken(token)).uid;
  } catch (error) {
    log("token verification failed", describe(error));
    return fail("unauthorized");
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail("invalid_request");
  }
  const body = parseStageActionBody(raw);
  if (!body) return fail("invalid_request");

  try {
    const outcome = await runStageAction(createAdminStore(getAdminDb()), {
      uid,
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
