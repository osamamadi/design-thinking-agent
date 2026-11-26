// Circuit breaker around the model provider (server only, pure apart from the injected clock/log).
// Why: the Gemini free tier answers 429 for most calls once its quota is gone, and every 429 still
// counts as a request on the usage page. A rate-limited call is never retried, and after the FIRST
// 429 this server instance sends NO call to Gemini for BREAKER_OPEN_MS (60 s): calls inside that
// window fail locally with `rate_limited` ("the companion is busy") without touching the network.
// The state is per server instance (module level in src/lib/gemini/index.ts), which is the point:
// it needs no database and cannot itself cause extra requests.
import { isQuotaError, quotaRetryDelayMs } from "./errors";
import { ModelError, type ModelChunk, type ModelProvider, type StreamRequest } from "./types";

/** How long every call is refused after a 429. */
export const BREAKER_OPEN_MS = 60_000;

export interface BreakerStats {
  /** 429s that opened the breaker. */
  trips: number;
  /** Calls refused locally while it was open (no request reached Gemini). */
  blocked: number;
  /** Calls that did reach the provider. */
  passed: number;
  /** Epoch ms until which calls are refused (0 = closed). */
  openUntil: number;
}

export interface BreakerOptions {
  now?: () => number;
  openMs?: number;
  /** Server log. Counts only: never request data, keys or raw provider messages. */
  log?: (message: string, details?: Record<string, unknown>) => void;
}

export interface GuardedProvider extends ModelProvider {
  stats(): BreakerStats;
}

export function withCircuitBreaker(
  provider: ModelProvider,
  options: BreakerOptions = {},
): GuardedProvider {
  const now = options.now ?? Date.now;
  const openMs = options.openMs ?? BREAKER_OPEN_MS;
  const log = options.log ?? (() => {});
  const stats: BreakerStats = { trips: 0, blocked: 0, passed: 0, openUntil: 0 };

  return {
    name: provider.name,
    stats: () => ({ ...stats }),
    async *stream(request: StreamRequest): AsyncGenerator<ModelChunk> {
      const t = now();
      if (t < stats.openUntil) {
        stats.blocked++;
        const waitMs = stats.openUntil - t;
        log("gemini: call refused, circuit open after a 429 (no request sent)", {
          secondsLeft: Math.ceil(waitMs / 1000),
          trips: stats.trips,
          blocked: stats.blocked,
        });
        // Not transient: nothing retries a refused call.
        throw new ModelError("rate_limited", false, "Gemini circuit open", {
          retryAfterMs: waitMs,
        });
      }

      stats.passed++;
      try {
        yield* provider.stream(request);
      } catch (error) {
        if (!isQuotaError(error)) throw error;
        stats.trips++;
        stats.openUntil = now() + openMs;
        log("gemini: 429 received, circuit open (no calls to Gemini until it closes)", {
          openSeconds: Math.round(openMs / 1000),
          trips: stats.trips,
          blocked: stats.blocked,
          passed: stats.passed,
        });
        // Not transient: a rate-limited call is never retried (not even once).
        throw new ModelError("rate_limited", false, "Gemini rate limited", {
          cause: error,
          retryAfterMs: quotaRetryDelayMs(error) ?? openMs,
        });
      }
    },
  };
}
