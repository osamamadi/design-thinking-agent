// Gemini quota / rate-limit mapping (mocked error shapes only; no real Gemini call).
import { ApiError } from "@google/genai";
import { describe, expect, it } from "vitest";
import { withRetry } from "@/lib/retry";
import {
  isQuotaError,
  MAX_QUOTA_WAIT_MS,
  modelRetryDelay,
  quotaRetryDelayMs,
  toModelError,
} from "./errors";
import { ModelError } from "./types";

const QUOTA_BODY = JSON.stringify({
  error: {
    code: 429,
    message: "You exceeded your current quota, please check your plan and billing details.",
    status: "RESOURCE_EXHAUSTED",
    details: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "37s" }],
  },
});

const quotaShapes: [string, unknown][] = [
  ["ApiError 429", new ApiError({ message: QUOTA_BODY, status: 429 })],
  [
    "ApiError 429 with a plain message",
    new ApiError({ message: "Too Many Requests", status: 429 }),
  ],
  ["Error with the JSON body", new Error(`got status: 429. ${QUOTA_BODY}`)],
  ["RESOURCE_EXHAUSTED text", new Error("8 RESOURCE_EXHAUSTED: Resource has been exhausted")],
  ["quota text", new Error("Quota exceeded for metric generate_content_free_tier_requests")],
  ["rate limit text", new Error("Rate limit reached, slow down")],
  ["status as a string", Object.assign(new Error("x"), { status: "RESOURCE_EXHAUSTED" })],
  ["statusCode 429", Object.assign(new Error("x"), { statusCode: 429 })],
  [
    "wrapped cause",
    new Error("fetch failed", { cause: new ApiError({ message: "q", status: 429 }) }),
  ],
];

describe("quota errors", () => {
  it.each(quotaShapes)("%s -> rate_limited, without the raw message", (_name, error) => {
    expect(isQuotaError(error)).toBe(true);
    const mapped = toModelError(error) as ModelError;
    expect(mapped).toBeInstanceOf(ModelError);
    expect(mapped.code).toBe("rate_limited");
    expect(mapped.transient).toBe(true);
    expect(mapped.message).not.toMatch(/billing|exhausted|exceeded/i);
  });

  it("other errors keep their old codes", () => {
    expect((toModelError(new ApiError({ message: "bad", status: 400 })) as ModelError).code).toBe(
      "model_unavailable",
    );
    const down = toModelError(new ApiError({ message: "down", status: 503 })) as ModelError;
    expect([down.code, down.transient]).toEqual(["model_unavailable", true]);
    expect((toModelError(new Error("boom")) as ModelError).code).toBe("unknown");
    expect(isQuotaError(new Error("boom"))).toBe(false);
    expect(isQuotaError(new ModelError("model_unavailable", true, "x"))).toBe(false);
    const abort = Object.assign(new Error("a"), { name: "AbortError" });
    expect(toModelError(abort)).toBe(abort);
  });

  it("reads the suggested retry delay", () => {
    expect(quotaRetryDelayMs(new Error(QUOTA_BODY))).toBe(37_000);
    expect(quotaRetryDelayMs(new Error('"retryDelay": "1.5s"'))).toBe(1_500);
    expect(quotaRetryDelayMs(new Error("Please retry in 0.8s."))).toBe(800);
    expect(quotaRetryDelayMs(new Error("quota"))).toBeNull();
    const mapped = toModelError(new ApiError({ message: QUOTA_BODY, status: 429 })) as ModelError;
    expect(mapped.retryAfterMs).toBe(37_000);
  });
});

describe("modelRetryDelay", () => {
  const quota = (retryAfterMs: number | null) =>
    new ModelError("rate_limited", true, "q", { retryAfterMs });

  it("retries a quota error once: the default delay, a tiny suggested one, never a long one", () => {
    expect(modelRetryDelay(quota(null), 1, 1000)).toBe(1000);
    expect(modelRetryDelay(quota(500), 1, 1000)).toBe(500);
    expect(modelRetryDelay(quota(MAX_QUOTA_WAIT_MS + 1), 1, 1000)).toBeNull();
    expect(modelRetryDelay(quota(null), 2, 2000)).toBeNull();
  });

  it("keeps the default backoff for other errors", () => {
    expect(modelRetryDelay(new ModelError("model_unavailable", true, "x"), 3, 4000)).toBe(4000);
  });

  it("caps withRetry at two calls for quota errors", async () => {
    let calls = 0;
    const waits: number[] = [];
    await expect(
      withRetry(
        async () => {
          calls++;
          throw quota(null);
        },
        { retryDelay: modelRetryDelay, sleep: async (ms) => void waits.push(ms) },
      ),
    ).rejects.toMatchObject({ code: "rate_limited" });
    expect(calls).toBe(2);
    expect(waits).toEqual([1000]);
  });
});
