// Retry with exponential backoff for transient failures (429, 5xx, network).
// Pure and dependency-free: `sleep` and `isTransient` are injectable so tests run instantly.

export const DEFAULT_RETRY_DELAYS_MS = [1000, 2000, 4000] as const;

export interface RetryOptions {
  /** Delay before each retry; its length is the number of retries (default 1s, 2s, 4s). */
  delaysMs?: readonly number[];
  /** Decides whether an error is worth retrying (default: `isTransientError`). */
  isTransient?: (error: unknown) => boolean;
  /** Injectable for tests. Must reject (or resolve early) when `signal` aborts. */
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  /** Stops retrying (and waiting) once aborted. */
  signal?: AbortSignal;
  /**
   * Per-error override of the next delay: gets the error, the retry number (1 = first retry) and
   * the default delay; returns the delay to use, or null to stop retrying (rethrow).
   */
  retryDelay?: (error: unknown, attempt: number, delayMs: number) => number | null;
  /** Called before each retry, e.g. for server-side logging. */
  onRetry?: (error: unknown, attempt: number, delayMs: number) => void;
}

export function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortReason(signal));
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortReason(signal));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function abortReason(signal?: AbortSignal): unknown {
  return signal?.reason ?? new DOMException("Aborted", "AbortError");
}

const TRANSIENT_NETWORK_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "EAI_AGAIN",
  "EPIPE",
  "ENOTFOUND",
  "UND_ERR_SOCKET",
  "UND_ERR_CONNECT_TIMEOUT",
]);

function readNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  return undefined;
}

/** HTTP-like status carried by an error (`status`, `statusCode` or `code`), if any. */
export function errorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const e = error as Record<string, unknown>;
  return readNumber(e.status) ?? readNumber(e.statusCode) ?? readNumber(e.code);
}

/** 408, 429, 5xx and common network failures are transient; everything else is not. */
export function isTransientError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const e = error as Record<string, unknown>;
  if (e.transient === true) return true;
  if (e.transient === false) return false;
  const status = errorStatus(error);
  if (status !== undefined) return status === 408 || status === 429 || status >= 500;
  if (typeof e.code === "string" && TRANSIENT_NETWORK_CODES.has(e.code)) return true;
  // fetch() in Node/browsers reports network failures as TypeError("fetch failed" / "Failed to fetch").
  if (error instanceof TypeError && /fetch/i.test(error.message)) return true;
  return e.cause !== undefined && e.cause !== error ? isTransientError(e.cause) : false;
}

/**
 * Runs `fn` and retries it on transient errors. `attempt` starts at 0.
 * Non-transient errors and errors after the last retry are rethrown unchanged.
 */
export async function withRetry<T>(
  fn: (attempt: number) => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const delays = options.delaysMs ?? DEFAULT_RETRY_DELAYS_MS;
  const isTransient = options.isTransient ?? isTransientError;
  const sleep = options.sleep ?? defaultSleep;
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (error) {
      const base = delays[attempt];
      if (base === undefined || options.signal?.aborted || !isTransient(error)) throw error;
      const delay = options.retryDelay ? options.retryDelay(error, attempt + 1, base) : base;
      if (delay === null) throw error;
      options.onRetry?.(error, attempt + 1, delay);
      await sleep(delay, options.signal);
    }
  }
}
