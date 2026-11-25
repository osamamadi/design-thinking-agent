// Gemini error -> client-safe ModelError (pure; tested with mocked error shapes, no real calls).
// A quota / rate-limit answer (HTTP 429, RESOURCE_EXHAUSTED, "quota", "rate limit"), in any shape
// the @google/genai SDK throws it (ApiError with `status`, an Error whose message holds the JSON
// error body, or a wrapped `cause`), becomes `rate_limited` ("the companion is busy"), never
// confused with our own `daily_limit`. The raw message is kept only as the error's cause, for the
// server log; the client only ever sees the code.
import { errorStatus, isTransientError } from "@/lib/retry";
import { ModelError } from "./types";

/** Longest Gemini retryDelay we are willing to wait inside one request (Vercel time limits). */
export const MAX_QUOTA_WAIT_MS = 2_000;

const QUOTA_TEXT = /resource[_ ]exhausted|quota|rate[ -]?limit|too many requests/i;
const JSON_CODE_429 = /"code"\s*:\s*429\b/;

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null) {
    const m = (error as { message?: unknown }).message;
    return typeof m === "string" ? m : "";
  }
  return typeof error === "string" ? error : "";
}

function causeOf(error: unknown): unknown {
  if (typeof error !== "object" || error === null) return undefined;
  const cause = (error as { cause?: unknown }).cause;
  return cause !== error ? cause : undefined;
}

/** True for every shape of a Gemini quota / rate-limit error (follows `cause` a few levels). */
export function isQuotaError(error: unknown, depth = 0): boolean {
  if (error === null || error === undefined || depth > 3) return false;
  if (error instanceof ModelError) return error.code === "rate_limited";
  if (errorStatus(error) === 429) return true;
  const e = error as { status?: unknown; code?: unknown };
  if (typeof e.status === "string" && QUOTA_TEXT.test(e.status)) return true;
  if (typeof e.code === "string" && QUOTA_TEXT.test(e.code)) return true;
  const message = messageOf(error);
  if (message && (QUOTA_TEXT.test(message) || JSON_CODE_429.test(message))) return true;
  return isQuotaError(causeOf(error), depth + 1);
}

/**
 * The server's suggested wait in ms, if it said one: google.rpc.RetryInfo `"retryDelay": "37s"`
 * (or "1.5s") in the JSON body, or "Please retry in 3.2s" in the message. null when absent.
 */
export function quotaRetryDelayMs(error: unknown): number | null {
  const text = `${messageOf(error)} ${messageOf(causeOf(error))}`;
  const match =
    text.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/) ??
    text.match(/retry in (\d+(?:\.\d+)?)\s*(?:s\b|sec)/i);
  if (!match) return null;
  return Math.round(Number(match[1]) * 1000);
}

/** Maps SDK / network errors to a client-safe ModelError (abort errors pass through). */
export function toModelError(error: unknown): ModelError | Error {
  if (error instanceof ModelError) return error;
  if (error instanceof Error && error.name === "AbortError") return error;
  if (isQuotaError(error)) {
    return new ModelError("rate_limited", true, "Gemini rate limited", {
      cause: error,
      retryAfterMs: quotaRetryDelayMs(error),
    });
  }
  const status = errorStatus(error);
  if (status !== undefined && status >= 400) {
    const transient = status === 408 || status >= 500;
    return new ModelError("model_unavailable", transient, `Gemini API error ${status}`, {
      cause: error,
    });
  }
  const transient = isTransientError(error);
  return new ModelError(
    transient ? "model_unavailable" : "unknown",
    transient,
    "Gemini call failed",
    {
      cause: error,
    },
  );
}

/**
 * Retry policy for one model call (passed to withRetry as `retryDelay`). Quota errors are retried
 * at most ONCE, and only when the server's wait is tiny (<= MAX_QUOTA_WAIT_MS; unknown -> the
 * normal first delay). Everything else keeps the default backoff.
 */
export function modelRetryDelay(error: unknown, attempt: number, delayMs: number): number | null {
  if (!isQuotaError(error)) return delayMs;
  if (attempt > 1) return null;
  const wanted = error instanceof ModelError ? error.retryAfterMs : quotaRetryDelayMs(error);
  if (wanted === null || wanted === undefined) return delayMs;
  return wanted <= MAX_QUOTA_WAIT_MS ? Math.max(wanted, 0) : null;
}
