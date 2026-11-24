import { afterEach, describe, expect, it, vi } from "vitest";
import { isDevMock } from "./enabled";

describe("isDevMock", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is off by default", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DEV_MOCK", "");
    vi.stubEnv("NEXT_PUBLIC_DEV_MOCK", "");
    expect(isDevMock()).toBe(false);
  });

  it("turns on with DEV_MOCK=1 outside production", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DEV_MOCK", "1");
    expect(isDevMock()).toBe(true);
  });

  it("turns on on the client with NEXT_PUBLIC_DEV_MOCK=1 outside production", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DEV_MOCK", "");
    vi.stubEnv("NEXT_PUBLIC_DEV_MOCK", "1");
    expect(isDevMock()).toBe(true);
  });

  it("can never be turned on in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEV_MOCK", "1");
    vi.stubEnv("NEXT_PUBLIC_DEV_MOCK", "1");
    expect(isDevMock()).toBe(false);
  });
});
