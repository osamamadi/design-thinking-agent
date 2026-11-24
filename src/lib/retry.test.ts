import { describe, expect, it, vi } from "vitest";
import { isTransientError, withRetry } from "./retry";

const httpError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });

function recordingSleep() {
  const calls: number[] = [];
  const sleep = async (ms: number) => {
    calls.push(ms);
  };
  return { calls, sleep };
}

describe("withRetry", () => {
  it("returns the first successful result without sleeping", async () => {
    const { calls, sleep } = recordingSleep();
    await expect(withRetry(async () => "ok", { sleep })).resolves.toBe("ok");
    expect(calls).toEqual([]);
  });

  it("retries transient errors with 1s, 2s, 4s backoff, then succeeds", async () => {
    const { calls, sleep } = recordingSleep();
    const fn = vi
      .fn<(attempt: number) => Promise<string>>()
      .mockRejectedValueOnce(httpError(429))
      .mockRejectedValueOnce(httpError(503))
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce("ok");
    await expect(withRetry(fn, { sleep })).resolves.toBe("ok");
    expect(calls).toEqual([1000, 2000, 4000]);
    expect(fn.mock.calls.map(([attempt]) => attempt)).toEqual([0, 1, 2, 3]);
  });

  it("gives up after 3 retries and rethrows the last error", async () => {
    const { calls, sleep } = recordingSleep();
    const last = httpError(500);
    const fn = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(httpError(500))
      .mockRejectedValueOnce(httpError(500))
      .mockRejectedValueOnce(httpError(500))
      .mockRejectedValueOnce(last);
    await expect(withRetry(fn, { sleep })).rejects.toBe(last);
    expect(fn).toHaveBeenCalledTimes(4);
    expect(calls).toEqual([1000, 2000, 4000]);
  });

  it("does not retry non-transient errors", async () => {
    const { calls, sleep } = recordingSleep();
    const error = httpError(400);
    const fn = vi.fn<() => Promise<string>>().mockRejectedValue(error);
    await expect(withRetry(fn, { sleep })).rejects.toBe(error);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(calls).toEqual([]);
  });

  it("uses an injected isTransient predicate", async () => {
    const { sleep } = recordingSleep();
    const fn = vi.fn<() => Promise<string>>().mockRejectedValueOnce("boom").mockResolvedValue("ok");
    await expect(withRetry(fn, { sleep, isTransient: (e) => e === "boom" })).resolves.toBe("ok");
  });

  it("stops retrying once the signal is aborted", async () => {
    const controller = new AbortController();
    const fn = vi.fn<() => Promise<string>>().mockImplementation(async () => {
      controller.abort();
      throw httpError(503);
    });
    await expect(withRetry(fn, { signal: controller.signal })).rejects.toMatchObject({
      status: 503,
    });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("the default sleep waits real time (fake timers)", async () => {
    vi.useFakeTimers();
    try {
      const fn = vi
        .fn<() => Promise<string>>()
        .mockRejectedValueOnce(httpError(503))
        .mockResolvedValue("ok");
      const promise = withRetry(fn);
      await vi.advanceTimersByTimeAsync(999);
      expect(fn).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      await expect(promise).resolves.toBe("ok");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("isTransientError", () => {
  it.each([
    [httpError(429), true],
    [httpError(500), true],
    [httpError(503), true],
    [httpError(408), true],
    [httpError(400), false],
    [httpError(401), false],
    [httpError(404), false],
    [Object.assign(new Error("reset"), { code: "ECONNRESET" }), true],
    [new TypeError("fetch failed"), true],
    [new Error("random"), false],
    [Object.assign(new Error("x"), { transient: true }), true],
    ["string error", false],
  ])("%s -> %s", (error, expected) => {
    expect(isTransientError(error)).toBe(expected);
  });
});
