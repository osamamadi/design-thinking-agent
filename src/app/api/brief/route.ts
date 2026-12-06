// /api/brief (docs/phase-5-contract.md): the team's project brief, for team members only.
// GET ?projectId= reads the current brief; POST saves a new version (no model call), refused with
// `workshop_closed` (409) once the admin closed the workshop. The brief
// itself is server-only in Firestore; the logic lives in src/lib/data/briefs.ts. Both handlers read
// `request.headers` first (authenticateRequest), so with cacheComponents they run at request time.
import { authenticateRequest } from "@/lib/auth/request";
import { BRIEF_ERROR_STATUS } from "@/lib/brief/client";
import { BRIEF_MAX_BODY_BYTES, parseBriefSaveBody } from "@/lib/brief/content";
import { describe } from "@/lib/chat/turn";
import { readBriefForMember, saveBrief, type BriefSaveOutcome } from "@/lib/data/briefs";
import { isValidId } from "@/lib/ids";
import type { BriefErrorCode, BriefGetResult, BriefSaveResult } from "@/lib/types";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

/** A closed workshop refuses saves (reading stays allowed). */
const WORKSHOP_CLOSED_STATUS = 409;

function json(result: BriefGetResult | BriefSaveResult | BriefSaveOutcome): Response {
  return Response.json(result, {
    status: result.ok
      ? 200
      : result.code === "workshop_closed"
        ? WORKSHOP_CLOSED_STATUS
        : BRIEF_ERROR_STATUS[result.code],
    headers: { "Cache-Control": "no-store" },
  });
}

const fail = (code: BriefErrorCode) => json({ ok: false, code });

function log(message: string, details?: Record<string, unknown>) {
  console.error(`[api/brief] ${message}`, details ?? "");
}

export async function GET(request: Request): Promise<Response> {
  const auth = await authenticateRequest(request, log);
  if (!auth.ok) return fail(auth.code);
  const projectId = new URL(request.url).searchParams.get("projectId");
  if (!isValidId(projectId)) return fail("invalid_request");
  try {
    return json(await readBriefForMember(auth.store, { projectId }, auth.caller.uid));
  } catch (error) {
    log("read failed", describe(error));
    return fail("unknown");
  }
}

export async function POST(request: Request): Promise<Response> {
  const auth = await authenticateRequest(request, log);
  if (!auth.ok) return fail(auth.code);

  // Hard cap on the raw body: refuse a declared oversize body before reading it, and check the
  // real size too (the header can be missing or wrong).
  if (Number(request.headers.get("content-length") ?? 0) > BRIEF_MAX_BODY_BYTES) {
    return fail("invalid_request");
  }
  let raw: unknown;
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).length > BRIEF_MAX_BODY_BYTES) {
      return fail("invalid_request");
    }
    raw = JSON.parse(text);
  } catch {
    return fail("invalid_request");
  }
  const body = parseBriefSaveBody(raw);
  if (!body) return fail("invalid_request");

  try {
    const result = await saveBrief(auth.store, {
      ref: { projectId: body.projectId },
      uid: auth.caller.uid,
      name: auth.caller.name,
      input: body.input,
      now: Date.now(),
    });
    if (!result.ok) log("save refused", { code: result.code });
    return json(result);
  } catch (error) {
    log("save failed", describe(error));
    return fail("unknown");
  }
}
