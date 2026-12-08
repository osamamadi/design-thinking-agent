// /api/questionnaire (docs/must-list-contract.md A3): the paper's reflection questionnaire.
// GET: the caller's own answers and whether the questionnaire is available. POST { answers }: save,
// EVERY item answered or invalid_request (overwrites an earlier submission). Effective student role, in a team, any workshop state.
// The logic lives in src/lib/questionnaire/server.ts. Both handlers read `request.headers` first
// (authenticateRequest), so with cacheComponents they run at request time. Never cached.
import { authenticateRequest } from "@/lib/auth/request";
import { describe } from "@/lib/chat/turn";
import {
  parseQuestionnaireBody,
  QUESTIONNAIRE_ERROR_STATUS,
  QUESTIONNAIRE_MAX_BODY_BYTES,
  readQuestionnaire,
  submitQuestionnaire,
} from "@/lib/questionnaire/server";
import type { QuestionnaireErrorCode, QuestionnaireResult } from "@/lib/types";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

function json(result: QuestionnaireResult): Response {
  return Response.json(result, {
    status: result.ok ? 200 : QUESTIONNAIRE_ERROR_STATUS[result.code],
    headers: { "Cache-Control": "no-store" },
  });
}

const fail = (code: QuestionnaireErrorCode) => json({ ok: false, code });

function log(message: string, details?: Record<string, unknown>) {
  console.error(`[api/questionnaire] ${message}`, details ?? "");
}

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateRequest(request, log);
  if (!auth.ok) return fail(auth.code);
  try {
    return json(await readQuestionnaire(auth.store, auth.caller));
  } catch (error) {
    log("read failed", describe(error));
    return fail("unknown");
  }
}

export async function POST(request: Request): Promise<Response> {
  const auth = await authenticateRequest(request, log);
  if (!auth.ok) return fail(auth.code);
  if (Number(request.headers.get("content-length") ?? 0) > QUESTIONNAIRE_MAX_BODY_BYTES) {
    return fail("invalid_request");
  }
  let body: ReturnType<typeof parseQuestionnaireBody> = null;
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).length <= QUESTIONNAIRE_MAX_BODY_BYTES) {
      body = parseQuestionnaireBody(JSON.parse(text));
    }
  } catch {
    body = null;
  }
  try {
    // Role and availability are checked before the body, so a bad body never hides them.
    const result = await submitQuestionnaire(auth.store, auth.caller, body, Date.now());
    if (!result.ok) log("submit refused", { code: result.code });
    return json(result);
  } catch (error) {
    log("submit failed", describe(error));
    return fail("unknown");
  }
}
