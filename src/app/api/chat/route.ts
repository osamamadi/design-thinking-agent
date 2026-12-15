// POST /api/chat: verify the Firebase ID token + resolve the caller, validate the body, then
// stream one chat turn as NDJSON (docs/phase-3-contract.md). Refusals before the stream (not a
// member, reply in progress, daily limit) are JSON errors with their HTTP status. The turn logic lives in src/lib/chat/turn.ts.
// POST route handlers are never cached; the default Node runtime runs the Admin SDK.
import { encodeEvent, NDJSON_CONTENT_TYPE } from "@/lib/chat/ndjson";
import { ChatTurnError, describe, startChatTurn } from "@/lib/chat/turn";
import { authenticateRequest } from "@/lib/auth/request";
import { parseChatRequestBody } from "@/lib/chat/validate";
import { getModelProvider } from "@/lib/gemini";
import { buildSystemPrompt } from "@/lib/prompt";
import type { ChatErrorCode } from "@/lib/types";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

const STATUS: Record<ChatErrorCode, number> = {
  unauthorized: 401,
  invalid_request: 400,
  rate_limited: 429,
  model_unavailable: 503,
  network: 502,
  unknown: 500,
  forbidden: 403,
  not_found: 404,
  reply_in_progress: 409,
  daily_limit: 429,
  workshop_closed: 409,
};

function errorResponse(code: ChatErrorCode): Response {
  return new Response(encodeEvent({ type: "error", code }).trim(), {
    status: STATUS[code],
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function log(message: string, details?: Record<string, unknown>) {
  // `[usage]` (token counts per model call, never text) is information, not an error.
  if (message === "[usage]") console.info(`[api/chat] ${message}`, details ?? "");
  else console.error(`[api/chat] ${message}`, details ?? "");
}

export async function POST(request: Request): Promise<Response> {
  const auth = await authenticateRequest(request, log);
  if (!auth.ok) return errorResponse(auth.code);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return errorResponse("invalid_request");
  }
  const body = parseChatRequestBody(raw);
  if (!body) return errorResponse("invalid_request");

  let provider;
  try {
    provider = getModelProvider();
  } catch (error) {
    log("model provider unavailable", describe(error));
    return errorResponse("model_unavailable");
  }

  try {
    const stream = await startChatTurn(
      { store: auth.store, provider, systemPrompt: buildSystemPrompt, log },
      {
        uid: auth.caller.uid,
        // users/{uid}.displayName, fallback the email prefix (resolveCaller).
        authorName: auth.caller.name,
        userSeed: auth.seed,
        body,
        signal: request.signal,
      },
    );
    return new Response(stream, {
      headers: {
        "Content-Type": NDJSON_CONTENT_TYPE,
        "Cache-Control": "no-store, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    if (error instanceof ChatTurnError) return errorResponse(error.code);
    log("could not start the turn", describe(error));
    return errorResponse("unknown");
  }
}
