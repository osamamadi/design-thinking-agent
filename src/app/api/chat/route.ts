// POST /api/chat: verify the Firebase ID token, validate the body, then stream one chat turn
// as NDJSON (see docs/phase-1-contract.md). The turn logic lives in src/lib/chat/turn.ts.
// POST route handlers are never cached; the default Node runtime runs the Admin SDK.
import { encodeEvent, NDJSON_CONTENT_TYPE } from "@/lib/chat/ndjson";
import { describe, startChatTurn } from "@/lib/chat/turn";
import { bearerToken, parseChatRequestBody } from "@/lib/chat/validate";
import { createAdminStore } from "@/lib/data/admin-store";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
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
};

function errorResponse(code: ChatErrorCode): Response {
  return new Response(encodeEvent({ type: "error", code }).trim(), {
    status: STATUS[code],
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function log(message: string, details?: Record<string, unknown>) {
  console.error(`[api/chat] ${message}`, details ?? "");
}

export async function POST(request: Request): Promise<Response> {
  const token = bearerToken(request.headers.get("authorization"));
  if (!token) return errorResponse("unauthorized");

  let decoded: Awaited<ReturnType<ReturnType<typeof getAdminAuth>["verifyIdToken"]>>;
  try {
    decoded = await getAdminAuth().verifyIdToken(token);
  } catch (error) {
    log("token verification failed", describe(error));
    return errorResponse("unauthorized");
  }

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
      { store: createAdminStore(getAdminDb()), provider, systemPrompt: buildSystemPrompt, log },
      {
        uid: decoded.uid,
        userSeed: {
          displayName: typeof decoded.name === "string" ? decoded.name : null,
          email: decoded.email ?? null,
          photoURL: decoded.picture ?? null,
        },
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
    log("could not start the turn", describe(error));
    return errorResponse("unknown");
  }
}
