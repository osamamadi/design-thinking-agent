// Server only: the shared shape of the student-flow route handlers (JSON in, FlowResult out,
// `Cache-Control: no-store`, status from FLOW_ERROR_STATUS). Never import from client code.
import { authenticateRequest } from "@/lib/auth/request";
import type { Caller } from "@/lib/auth/session";
import type { DocStore } from "@/lib/data/store";
import type { FlowErrorCode, FlowResult } from "@/lib/types";
import { BodyError, FLOW_ERROR_STATUS } from "./body";

export function flowJson(result: FlowResult<object>): Response {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (!result.ok && result.retryAfterSec !== undefined) {
    headers["Retry-After"] = String(result.retryAfterSec);
  }
  return Response.json(result, {
    status: result.ok ? 200 : FLOW_ERROR_STATUS[result.code],
    headers,
  });
}

const fail = (code: FlowErrorCode) => flowJson({ ok: false, code });

export interface FlowRouteContext<B> {
  caller: Caller;
  store: DocStore;
  body: B;
}

type Log = (message: string, details?: Record<string, unknown>) => void;

const logger =
  (name: string): Log =>
  (message, details) =>
    console.error(`[api/${name}] ${message}`, details ?? "");

/** Runs `handle`; thrown errors become `unknown` (500), details go to the server log only. */
async function run(log: Log, handle: () => Promise<FlowResult<object>>): Promise<Response> {
  try {
    return flowJson(await handle());
  } catch (error) {
    const e = error instanceof Error ? { name: error.name, message: error.message } : {};
    log("request failed", e);
    return fail("unknown");
  }
}

/**
 * Verifies the token, resolves the caller, parses the body (null = 400 invalid_request, a
 * BodyError = its own code), then runs `handle`.
 * Thrown errors become `unknown` (500); details go to the server log only.
 */
export async function handleFlowRoute<B, R extends FlowResult<object>>(
  request: Request,
  name: string,
  parse: (raw: unknown) => B | BodyError | null,
  handle: (context: FlowRouteContext<B>) => Promise<R>,
): Promise<Response> {
  const log = logger(name);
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
  if (body instanceof BodyError) return fail(body.code);
  return run(log, () => handle({ caller: auth.caller, store: auth.store, body }));
}

/** The same for a GET without a body (reads the Authorization header, so never prerendered). */
export async function handleFlowGet<R extends FlowResult<object>>(
  request: Request,
  name: string,
  handle: (context: Omit<FlowRouteContext<never>, "body">) => Promise<R>,
): Promise<Response> {
  const log = logger(name);
  const auth = await authenticateRequest(request, log);
  if (!auth.ok) return fail(auth.code);
  return run(log, () => handle({ caller: auth.caller, store: auth.store }));
}
