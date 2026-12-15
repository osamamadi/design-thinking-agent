import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addJoinScreenHolder,
  clearPendingJoin,
  holdJoinScreen,
  peekPendingJoin,
  PENDING_JOIN_KEY,
  PENDING_JOIN_TTL_MS,
  pendingJoinActive,
  releaseJoinScreen,
  savePendingJoin,
  subscribePendingJoin,
  takePendingJoin,
  type PendingStorage,
} from "./pending-join";
import { flowStep } from "./step";

function memoryStorage(): PendingStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const T0 = 1_700_000_000_000;

afterEach(() => {
  releaseJoinScreen();
  vi.useRealTimers();
});

describe("pending join (sessionStorage)", () => {
  it("stores only a validated 6-digit code, as { code, savedAt }", () => {
    const storage = memoryStorage();
    for (const bad of ["12345", "1234567", "12a456", " 123456", "https://x.io/join/123456", ""]) {
      expect(savePendingJoin(bad, T0, storage)).toBe(false);
    }
    expect(storage.data.size).toBe(0);
    expect(savePendingJoin("012345", T0, storage)).toBe(true);
    expect(JSON.parse(storage.data.get(PENDING_JOIN_KEY) ?? "")).toEqual({
      code: "012345",
      savedAt: T0,
    });
  });

  it("take returns the code once and removes it; peek keeps it", () => {
    const storage = memoryStorage();
    savePendingJoin("123456", T0, storage);
    expect(peekPendingJoin(T0 + 1, storage)).toBe("123456");
    expect(takePendingJoin(T0 + 1, storage)).toBe("123456");
    expect(takePendingJoin(T0 + 2, storage)).toBeNull();
    expect(storage.data.size).toBe(0);
  });

  it("ignores and removes codes older than 1 hour, from the future, or malformed", () => {
    const storage = memoryStorage();
    savePendingJoin("123456", T0, storage);
    expect(peekPendingJoin(T0 + PENDING_JOIN_TTL_MS, storage)).toBe("123456");
    expect(takePendingJoin(T0 + PENDING_JOIN_TTL_MS + 1, storage)).toBeNull();

    savePendingJoin("123456", T0 + 5_000, storage);
    expect(peekPendingJoin(T0, storage)).toBeNull();
    expect(storage.data.size).toBe(0);

    const malformed = ["not json", "null", JSON.stringify({ code: "//evil", savedAt: T0 })];
    malformed.push(JSON.stringify({ code: "123456" }));
    for (const raw of malformed) {
      storage.data.set(PENDING_JOIN_KEY, raw);
      expect(peekPendingJoin(T0, storage)).toBeNull();
      expect(storage.data.size).toBe(0);
    }
  });

  it("never throws when storage is missing or blocked", () => {
    const fail = () => {
      throw new Error("SecurityError");
    };
    const blocked: PendingStorage = { getItem: fail, setItem: fail, removeItem: fail };
    expect(savePendingJoin("123456", T0, blocked)).toBe(false);
    expect(takePendingJoin(T0, blocked)).toBeNull();
    expect(() => clearPendingJoin(blocked)).not.toThrow();
    expect(savePendingJoin("123456", T0, null)).toBe(false);
    expect(peekPendingJoin(T0, null)).toBeNull();
  });

  it("notifies subscribers on save / clear", () => {
    const storage = memoryStorage();
    const listener = vi.fn();
    const unsubscribe = subscribePendingJoin(listener);
    savePendingJoin("123456", T0, storage);
    clearPendingJoin(storage);
    clearPendingJoin(storage); // nothing left: no extra notification
    unsubscribe();
    savePendingJoin("123456", T0, storage);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

describe("join-screen hold + flow step", () => {
  const user = {
    role: "student" as const,
    researchConsent: { agreed: true, at: 1 },
    activeWorkshop: { id: "w1", name: "W" },
  };
  // DISABLED (docs/DISABLED-FEATURES.md): a pending link no longer changes the flow step.
  const step = (hasTeam: boolean) =>
    flowStep({ user, sessionChecked: true, teamStatus: "ready", hasTeam }).step;

  it("a pending link is stored, but the flow stays on /team (join links are disabled)", () => {
    const storage = memoryStorage();
    expect(pendingJoinActive("w1", T0, storage)).toBe(false);
    expect(step(false)).toBe("team");
    savePendingJoin("123456", T0, storage);
    expect(pendingJoinActive("w1", T0, storage)).toBe(true);
    expect(step(false)).toBe("team");
    expect(step(true)).toBe("ready");
  });

  it("the hold applies only while a holder is mounted and the workshop is unchanged", () => {
    vi.useFakeTimers();
    const storage = memoryStorage();
    const remove = addJoinScreenHolder();
    holdJoinScreen("w1");
    expect(pendingJoinActive("w1", T0, storage)).toBe(true);
    expect(pendingJoinActive("w2", T0, storage)).toBe(false); // the join succeeded: new workshop
    // React dev double-mount: unmount + mount right away keeps the hold.
    remove();
    const again = addJoinScreenHolder();
    vi.runAllTimers();
    expect(pendingJoinActive("w1", T0, storage)).toBe(true);
    again();
    vi.runAllTimers();
    expect(pendingJoinActive("w1", T0, storage)).toBe(false);
  });
});
