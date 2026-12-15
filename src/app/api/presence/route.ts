// POST /api/presence (docs/simplify-contract.md Track B 8): welcome back. Body `{}`. Effective
// student role, in a team of the default workshop. Answers the caller's previous visit and what
// changed since then (src/lib/data/presence.ts). No model call anywhere in this path. Reads
// `request.headers` first (authenticateRequest), so with cacheComponents it runs at request
// time. Never cached.
import { authenticateRequest } from "@/lib/auth/request";
import { describe } from "@/lib/chat/turn";
import { recordPresence } from "@/lib/data/presence";
import type { PresenceErrorCode, PresenceResult } from "@/lib/types";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

const STATUS: Record<PresenceErrorCode, number> = {
  unauthorized: 401,
  forbidden: 403,
  no_team: 404,
  unknown: 500,
};

function json(result: PresenceResult): Response {
  return Response.json(result, {
    status: result.ok ? 200 : STATUS[result.code],
    headers: { "Cache-Control": "no-store" },
  });
}

function log(message: string, details?: Record<string, unknown>) {
  console.error(`[api/presence] ${message}`, details ?? "");
}

export async function POST(request: Request): Promise<Response> {
  const auth = await authenticateRequest(request, log);
  if (!auth.ok) return json({ ok: false, code: auth.code });
  try {
    return json(await recordPresence(auth.store, auth.caller, Date.now()));
  } catch (error) {
    log("presence failed", describe(error));
    return json({ ok: false, code: "unknown" });
  }
}
