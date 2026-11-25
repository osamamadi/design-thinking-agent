// Server only: the shared shape of the /api/admin/* route handlers. Missing/invalid token ->
// 401; any role below the level -> 404 { ok: false, code: "not_found" } (the admin area does
// not exist for them); thrown errors -> 500 unknown (details in the server log only).
// Every response is `Cache-Control: no-store`. Never import from client code.
import { authenticateRequest } from "@/lib/auth/request";
import type { Caller } from "@/lib/auth/session";
import type { DocStore } from "@/lib/data/store";
import { isValidId } from "@/lib/ids";
import type { AdminErrorCode, AdminResult } from "@/lib/types";
import { ADMIN_ERROR_STATUS, canAccessAdmin, type AdminLevel } from "./access";

export const NO_STORE = { "Cache-Control": "no-store" } as const;

export function adminJson(result: AdminResult<object>): Response {
  return Response.json(result, {
    status: result.ok ? 200 : ADMIN_ERROR_STATUS[result.code],
    headers: NO_STORE,
  });
}

export const adminFail = (code: AdminErrorCode) => adminJson({ ok: false, code });

export interface AdminRouteContext {
  caller: Caller;
  store: DocStore;
}

type Log = (message: string, details?: Record<string, unknown>) => void;

const logger =
  (name: string): Log =>
  (message, details) =>
    console.error(`[api/admin/${name}] ${message}`, details ?? "");

/** Runs `handle` for a caller whose role reaches `level`. `handle` returns a result or a Response. */
export async function handleAdminRoute(
  request: Request,
  name: string,
  level: AdminLevel,
  handle: (context: AdminRouteContext) => Promise<AdminResult<object> | Response>,
): Promise<Response> {
  const log = logger(name);
  const auth = await authenticateRequest(request, log);
  if (!auth.ok) return adminFail(auth.code);
  if (!canAccessAdmin(auth.caller.role, level)) return adminFail("not_found");

  try {
    const result = await handle({ caller: auth.caller, store: auth.store });
    return result instanceof Response ? result : adminJson(result);
  } catch (error) {
    const e = error instanceof Error ? { name: error.name, message: error.message } : {};
    log("request failed", e);
    return adminFail("unknown");
  }
}

/** JSON body or null (invalid JSON). */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

/** A dynamic `[id]` segment that is safe as one Firestore path segment, else null. */
export async function idParam(params: Promise<{ id: string }>): Promise<string | null> {
  const { id } = await params;
  return isValidId(id) ? id : null;
}
