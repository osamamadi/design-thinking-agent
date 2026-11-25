// Server only: the shared shape of the student-flow route handlers (JSON in, FlowResult out,
// `Cache-Control: no-store`, status from FLOW_ERROR_STATUS). Never import from client code.
import { authenticateRequest } from "@/lib/auth/request";
import type { Caller } from "@/lib/auth/session";
import type { DocStore } from "@/lib/data/store";
import type { FlowErrorCode, FlowResult } from "@/lib/types";
import { FLOW_ERROR_STATUS } from "./body";

export function flowJson(result: FlowResult<object>): Response {
  return Response.json(result, {
    status: result.ok ? 200 : FLOW_ERROR_STATUS[result.code],
    headers: { "Cache-Control": "no-store" },
  });
}

const fail = (code: FlowErrorCode) => flowJson({ ok: false, code });

export interface FlowRouteContext<B> {
  caller: Caller;
  store: DocStore;
  body: B;
}

/**
 * Verifies the token, resolves the caller, parses the body (null = 400), then runs `handle`.
 * Thrown errors become `unknown` (500); details go to the server log only.
 */
export async function handleFlowRoute<B, R extends FlowResult<object>>(
  request: Request,
  name: string,
  parse: (raw: unknown) => B | null,
  handle: (context: FlowRouteContext<B>) => Promise<R>,
): Promise<Response> {
  const log = (message: string, details?: Record<string, unknown>) =>
    console.error(`[api/${name}] ${message}`, details ?? "");

  const auth = await authenticateRequest(request, log);
  if (!auth.ok) return fail(auth.code);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail("invalid_request");
  }
  const body = parse(raw);
  if (body === null) return fail("invalid_request");

  try {
    return flowJson(await handle({ caller: auth.caller, store: auth.store, body }));
  } catch (error) {
    const e = error instanceof Error ? { name: error.name, message: error.message } : {};
    log("request failed", e);
    return fail("unknown");
  }
}
