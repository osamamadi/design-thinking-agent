// POST /api/wireframe (docs/must-list-contract.md): a team member saves an edit of the latest
// wireframe's labels and order as a new version. The logic lives in ./save-wireframe.ts. The
// handler reads `request.headers` first (authenticateRequest) and is a POST: never cached.
import { authenticateRequest } from "@/lib/auth/request";
import { describe } from "@/lib/chat/turn";
import type { WireframeErrorCode, WireframeSaveResult } from "@/lib/types";
import {
  parseWireframeSaveBody,
  WIREFRAME_ERROR_STATUS,
  WIREFRAME_MAX_BODY_BYTES,
} from "@/lib/wireframe/client";
import { saveTeamWireframe } from "./save-wireframe";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

function json(result: WireframeSaveResult): Response {
  return Response.json(result, {
    status: result.ok ? 200 : WIREFRAME_ERROR_STATUS[result.code],
    headers: { "Cache-Control": "no-store" },
  });
}

const fail = (code: WireframeErrorCode) => json({ ok: false, code });

function log(message: string, details?: Record<string, unknown>) {
  console.error(`[api/wireframe] ${message}`, details ?? "");
}

export async function POST(request: Request): Promise<Response> {
  const auth = await authenticateRequest(request, log);
  if (!auth.ok) return fail(auth.code);

  if (Number(request.headers.get("content-length") ?? 0) > WIREFRAME_MAX_BODY_BYTES) {
    return fail("invalid_request");
  }
  let raw: unknown;
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).length > WIREFRAME_MAX_BODY_BYTES) {
      return fail("invalid_request");
    }
    raw = JSON.parse(text);
  } catch {
    return fail("invalid_request");
  }
  const body = parseWireframeSaveBody(raw);
  if (!body) return fail("invalid_request");

  try {
    const outcome = await saveTeamWireframe(auth.store, {
      ...body,
      uid: auth.caller.uid,
      name: auth.caller.name,
      now: Date.now(),
    });
    if (outcome.detail) log("save refused", { detail: outcome.detail });
    return json(outcome.result);
  } catch (error) {
    log("save failed", describe(error));
    return fail("unknown");
  }
}
