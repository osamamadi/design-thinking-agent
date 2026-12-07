import { afterEach, describe, expect, it, vi } from "vitest";
import {
  assertDevSwitchesSafe,
  clientEmulatorConfig,
  DevSwitchError,
  REAL_PROJECT_ID,
  scriptedModelEnabled,
  serverEmulatorConfig,
  type DevEnv,
} from "./dev-switches";

/** A complete, safe local e2e environment (scripts/e2e-local.mjs sets these). */
const SAFE: DevEnv = {
  NODE_ENV: "development",
  NEXT_PUBLIC_USE_EMULATORS: "1",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-dta",
  FIREBASE_PROJECT_ID: "demo-dta",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  DTA_SCRIPTED_MODEL: "1",
};

/** What production / a normal dev run looks like: no switch at all. */
const REAL: DevEnv = {
  NODE_ENV: "production",
  FIREBASE_PROJECT_ID: REAL_PROJECT_ID,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: REAL_PROJECT_ID,
};

describe("switches off (default)", () => {
  it("changes nothing, in production or not, with the real project", () => {
    expect(serverEmulatorConfig(REAL)).toBeNull();
    expect(scriptedModelEnabled(REAL)).toBe(false);
    expect(() => assertDevSwitchesSafe(REAL)).not.toThrow();
    expect(
      clientEmulatorConfig({
        useEmulators: undefined,
        nodeEnv: "production",
        projectId: REAL_PROJECT_ID,
      }),
    ).toBeNull();
  });

  it("only exactly '1' turns the emulators on; an empty DTA_SCRIPTED_MODEL is off", () => {
    expect(serverEmulatorConfig({ ...REAL, NEXT_PUBLIC_USE_EMULATORS: "true" })).toBeNull();
    expect(scriptedModelEnabled({ ...REAL, DTA_SCRIPTED_MODEL: " " })).toBe(false);
  });
});

describe("switches on, safe", () => {
  it("returns the demo project", () => {
    expect(serverEmulatorConfig(SAFE)).toEqual({ projectId: "demo-dta" });
    expect(scriptedModelEnabled(SAFE)).toBe(true);
    expect(() => assertDevSwitchesSafe(SAFE)).not.toThrow();
    expect(
      clientEmulatorConfig({ useEmulators: "1", nodeEnv: "development", projectId: "demo-dta" }),
    ).toEqual({
      projectId: "demo-dta",
      authUrl: "http://127.0.0.1:9099",
      firestoreHost: "127.0.0.1",
      firestorePort: 8080,
    });
  });
});

describe("switches on, unsafe: they throw, never fall back", () => {
  it("refuses production (both switches, server and browser)", () => {
    const prod = { ...SAFE, NODE_ENV: "production" };
    expect(() => serverEmulatorConfig(prod)).toThrow(DevSwitchError);
    expect(() => scriptedModelEnabled(prod)).toThrow(/production/);
    expect(() => assertDevSwitchesSafe(prod)).toThrow(DevSwitchError);
    expect(() =>
      clientEmulatorConfig({ useEmulators: "1", nodeEnv: "production", projectId: "demo-dta" }),
    ).toThrow(/production/);
    // The scripted model alone, too.
    expect(() =>
      assertDevSwitchesSafe({ ...REAL, NODE_ENV: "production", DTA_SCRIPTED_MODEL: "1" }),
    ).toThrow(/DTA_SCRIPTED_MODEL/);
  });

  it("refuses the real project id", () => {
    for (const env of [
      { ...SAFE, FIREBASE_PROJECT_ID: REAL_PROJECT_ID },
      { ...SAFE, NEXT_PUBLIC_FIREBASE_PROJECT_ID: REAL_PROJECT_ID },
    ]) {
      expect(() => serverEmulatorConfig(env)).toThrow(/real project/);
    }
    expect(() =>
      scriptedModelEnabled({
        ...SAFE,
        NEXT_PUBLIC_USE_EMULATORS: undefined,
        FIREBASE_PROJECT_ID: REAL_PROJECT_ID,
      }),
    ).toThrow(/real project/);
    expect(() =>
      clientEmulatorConfig({
        useEmulators: "1",
        nodeEnv: "development",
        projectId: REAL_PROJECT_ID,
      }),
    ).toThrow(/real project/);
  });

  it("refuses a missing or non-demo project id", () => {
    expect(() => serverEmulatorConfig({ ...SAFE, FIREBASE_PROJECT_ID: undefined })).toThrow(
      /demo-/,
    );
    expect(() => serverEmulatorConfig({ ...SAFE, FIREBASE_PROJECT_ID: "other-project" })).toThrow(
      /demo-/,
    );
    expect(() => scriptedModelEnabled({ ...SAFE, FIREBASE_PROJECT_ID: undefined })).toThrow(
      /demo-/,
    );
    expect(() =>
      clientEmulatorConfig({ useEmulators: "1", nodeEnv: "development", projectId: undefined }),
    ).toThrow(/demo-/);
  });

  it("refuses emulator hosts that are missing or not local", () => {
    expect(() => serverEmulatorConfig({ ...SAFE, FIRESTORE_EMULATOR_HOST: undefined })).toThrow(
      /FIRESTORE_EMULATOR_HOST/,
    );
    expect(() =>
      serverEmulatorConfig({ ...SAFE, FIREBASE_AUTH_EMULATOR_HOST: "emulator.example.com:9099" }),
    ).toThrow(/FIREBASE_AUTH_EMULATOR_HOST/);
  });
});

describe("Admin SDK with the emulator switch", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.doUnmock("firebase-admin/app");
  });

  it("uses the demo project without a service account, and never reads the real key", async () => {
    const initializeApp = vi.fn(() => ({ name: "app" }));
    const cert = vi.fn();
    vi.doMock("firebase-admin/app", () => ({
      cert,
      getApp: vi.fn(),
      getApps: () => [],
      initializeApp,
    }));
    for (const [k, v] of Object.entries(SAFE)) vi.stubEnv(k, v ?? "");
    vi.stubEnv("FIREBASE_PRIVATE_KEY", "must-not-be-read");
    const { getAdminApp } = await import("./admin");
    getAdminApp();
    expect(initializeApp).toHaveBeenCalledWith({ projectId: "demo-dta" });
    expect(cert).not.toHaveBeenCalled();
  });

  it("throws instead of connecting when the switch is unsafe", async () => {
    const initializeApp = vi.fn();
    vi.doMock("firebase-admin/app", () => ({
      cert: vi.fn(),
      getApp: vi.fn(),
      getApps: () => [],
      initializeApp,
    }));
    for (const [k, v] of Object.entries(SAFE)) vi.stubEnv(k, v ?? "");
    vi.stubEnv("FIREBASE_PROJECT_ID", REAL_PROJECT_ID);
    const { getAdminApp } = await import("./admin");
    // Module reset: a fresh DevSwitchError class, so match the message.
    expect(() => getAdminApp()).toThrow(/real project/);
    expect(initializeApp).not.toHaveBeenCalled();
  });
});
