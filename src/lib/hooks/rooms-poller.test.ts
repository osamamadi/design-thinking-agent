import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoomsResult } from "@/lib/types";
import { ROOMS_POLL_MS, startRoomsPoller, type VisibilitySource } from "./rooms-poller";

class FakeDocument implements VisibilitySource {
  visibilityState: DocumentVisibilityState = "visible";
  private listeners = new Set<() => void>();
  addEventListener(_type: "visibilitychange", listener: () => void) {
    this.listeners.add(listener);
  }
  removeEventListener(_type: "visibilitychange", listener: () => void) {
    this.listeners.delete(listener);
  }
  get listenerCount() {
    return this.listeners.size;
  }
  setVisibility(state: DocumentVisibilityState) {
    this.visibilityState = state;
    this.listeners.forEach((listener) => listener());
  }
}

const okResult: RoomsResult = { ok: true, rooms: [], updatedAt: 1 };

/** A load that stays open until `finish()` is called. */
function slowLoad() {
  let finish: (value: RoomsResult) => void = () => undefined;
  const load = vi.fn(
    () =>
      new Promise<RoomsResult>((resolve) => {
        finish = resolve;
      }),
  );
  return { load, finish: (value: RoomsResult) => finish(value) };
}

let visibility: FakeDocument;
beforeEach(() => {
  vi.useFakeTimers();
  visibility = new FakeDocument();
});
afterEach(() => vi.useRealTimers());

function setup(enabled = true) {
  const load = vi.fn(async () => okResult);
  const onResult = vi.fn();
  const poller = startRoomsPoller({ enabled, load, onResult, visibility });
  return { load, onResult, poller };
}

describe("startRoomsPoller (useRooms gating)", () => {
  it("enabled = false: no request, no timer, no listener", async () => {
    const { load, poller } = setup(false);
    expect(poller).toBeNull();
    await vi.advanceTimersByTimeAsync(ROOMS_POLL_MS * 4);
    expect(load).not.toHaveBeenCalled();
    expect(visibility.listenerCount).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("no document (server render): nothing runs", () => {
    const load = vi.fn(async () => okResult);
    const poller = startRoomsPoller({ enabled: true, load, onResult: vi.fn(), visibility: null });
    expect(poller).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it("loads now, then every 15 s while visible", async () => {
    const { load, onResult, poller } = setup();
    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith(okResult);
    await vi.advanceTimersByTimeAsync(ROOMS_POLL_MS - 1);
    expect(load).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(load).toHaveBeenCalledTimes(2);
    poller?.stop();
  });

  it("a hidden tab makes no requests; becoming visible refreshes at once", async () => {
    visibility.visibilityState = "hidden";
    const { load, poller } = setup();
    await vi.advanceTimersByTimeAsync(ROOMS_POLL_MS * 3);
    expect(load).not.toHaveBeenCalled();
    visibility.setVisibility("visible");
    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(1);
    visibility.setVisibility("hidden");
    poller?.refresh(); // a manual refresh while hidden waits for the tab too
    await vi.advanceTimersByTimeAsync(ROOMS_POLL_MS * 3);
    expect(load).toHaveBeenCalledTimes(1);
    poller?.stop();
  });

  it("one request at a time; a refresh during a request runs once right after", async () => {
    const { load, finish } = slowLoad();
    const poller = startRoomsPoller({ enabled: true, load, onResult: vi.fn(), visibility });
    poller?.refresh();
    poller?.refresh();
    await vi.advanceTimersByTimeAsync(ROOMS_POLL_MS); // the interval tick is folded in too
    expect(load).toHaveBeenCalledTimes(1);
    finish(okResult);
    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(2);
    poller?.stop();
  });

  it("stop() (leaving the screen) ends the timer and the listener, and drops late answers", async () => {
    const { load, finish } = slowLoad();
    const onResult = vi.fn();
    const poller = startRoomsPoller({ enabled: true, load, onResult, visibility });
    poller?.stop();
    finish(okResult);
    await vi.advanceTimersByTimeAsync(ROOMS_POLL_MS * 4);
    visibility.setVisibility("visible");
    poller?.refresh();
    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(1);
    expect(onResult).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    expect(visibility.listenerCount).toBe(0);
  });

  it("a throwing load becomes `unknown`", async () => {
    const onResult = vi.fn();
    const load = vi.fn(async (): Promise<RoomsResult> => {
      throw new Error("boom");
    });
    const poller = startRoomsPoller({ enabled: true, load, onResult, visibility });
    await vi.advanceTimersByTimeAsync(0);
    expect(onResult).toHaveBeenCalledWith({ ok: false, code: "unknown" });
    poller?.stop();
  });
});
