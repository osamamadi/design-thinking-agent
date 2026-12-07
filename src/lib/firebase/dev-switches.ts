// Local end-to-end test switches (docs/E2E-LOCAL.md). Pure: no Firebase import, so the guards run
// from next.config.ts, src/instrumentation.ts, the browser client, the Admin SDK and tests alike.
//
// Two switches, both OFF unless set, both DEV ONLY:
// - NEXT_PUBLIC_USE_EMULATORS=1: the browser client and the Admin SDK talk to the local Auth and
//   Firestore emulators of a `demo-*` project (a demo project can never reach real Firebase).
// - DTA_SCRIPTED_MODEL (any non-empty value): /api/chat answers from the evals' scripted replies
//   (src/lib/gemini/scripted.ts) instead of Gemini.
// Each switch THROWS (never silently ignored) when NODE_ENV is "production", or when the project id
// is the real project or not a `demo-*` id. With a switch on, the real secrets (service account,
// Gemini key) are never read.

/** The real Firebase project. The switches refuse to run against it. */
export const REAL_PROJECT_ID = "design-thinking-agent";
/** Firebase "demo-" projects only exist in the emulators (no credentials, no real resources). */
export const DEMO_PROJECT_PREFIX = "demo-";

/** Fixed emulator addresses (firebase.json). */
export const EMULATOR_HOSTS = {
  auth: "127.0.0.1:9099",
  firestore: "127.0.0.1:8080",
} as const;

export class DevSwitchError extends Error {
  constructor(message: string) {
    super(`[dev switches] ${message} See docs/E2E-LOCAL.md.`);
    this.name = "DevSwitchError";
  }
}

/** The env subset the guards read (process.env fits). */
export type DevEnv = Partial<Record<string, string | undefined>>;

const isOn = (value: string | undefined) => value !== undefined && value.trim() !== "";

export const emulatorsRequested = (env: DevEnv) => env.NEXT_PUBLIC_USE_EMULATORS === "1";
export const scriptedModelRequested = (env: DevEnv) => isOn(env.DTA_SCRIPTED_MODEL);

const LOOPBACK = /^(127\.0\.0\.1|localhost|\[::1\]):\d{2,5}$/u;

function assertNotProduction(nodeEnv: string | undefined, name: string): void {
  if (nodeEnv === "production") {
    throw new DevSwitchError(
      `${name} is set but NODE_ENV is "production". It is a dev-only switch.`,
    );
  }
}

/** Throws unless `projectId` is a demo project id (and so never the real project). */
export function assertDemoProject(projectId: string | undefined, name: string): string {
  const id = (projectId ?? "").trim();
  if (id === REAL_PROJECT_ID) {
    throw new DevSwitchError(`${name} is the real project (${REAL_PROJECT_ID}).`);
  }
  if (!id.startsWith(DEMO_PROJECT_PREFIX)) {
    throw new DevSwitchError(`${name} must be a "${DEMO_PROJECT_PREFIX}*" project id.`);
  }
  return id;
}

export interface ServerEmulatorConfig {
  projectId: string;
}

/**
 * Server side (Admin SDK). null when the emulator switch is off. When on, it requires a demo
 * FIREBASE_PROJECT_ID and both standard emulator host variables on a loopback address (the Admin
 * SDK reads those itself), or it throws.
 */
export function serverEmulatorConfig(env: DevEnv): ServerEmulatorConfig | null {
  if (!emulatorsRequested(env)) return null;
  assertNotProduction(env.NODE_ENV, "NEXT_PUBLIC_USE_EMULATORS");
  const projectId = assertDemoProject(env.FIREBASE_PROJECT_ID, "FIREBASE_PROJECT_ID");
  assertDemoProject(env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, "NEXT_PUBLIC_FIREBASE_PROJECT_ID");
  for (const name of ["FIREBASE_AUTH_EMULATOR_HOST", "FIRESTORE_EMULATOR_HOST"]) {
    if (!LOOPBACK.test(env[name] ?? "")) {
      throw new DevSwitchError(`${name} must point at a local emulator (e.g. 127.0.0.1:8080).`);
    }
  }
  return { projectId };
}

export interface ClientEmulatorConfig {
  projectId: string;
  authUrl: string;
  firestoreHost: string;
  firestorePort: number;
}

/**
 * Browser side. Takes the values explicitly because NEXT_PUBLIC_* / NODE_ENV are inlined only
 * for literal `process.env.X` reads (src/lib/firebase/client.ts does those).
 */
export function clientEmulatorConfig(values: {
  useEmulators: string | undefined;
  nodeEnv: string | undefined;
  projectId: string | undefined;
}): ClientEmulatorConfig | null {
  if (values.useEmulators !== "1") return null;
  assertNotProduction(values.nodeEnv, "NEXT_PUBLIC_USE_EMULATORS");
  const projectId = assertDemoProject(values.projectId, "NEXT_PUBLIC_FIREBASE_PROJECT_ID");
  const [host, port] = EMULATOR_HOSTS.firestore.split(":");
  return {
    projectId,
    authUrl: `http://${EMULATOR_HOSTS.auth}`,
    firestoreHost: host,
    firestorePort: Number(port),
  };
}

/**
 * The scripted model switch: false when off. When on, it requires a non-production NODE_ENV and a
 * demo FIREBASE_PROJECT_ID (so scripted replies never land in the real project), or it throws.
 */
export function scriptedModelEnabled(env: DevEnv): boolean {
  if (!scriptedModelRequested(env)) return false;
  assertNotProduction(env.NODE_ENV, "DTA_SCRIPTED_MODEL");
  assertDemoProject(env.FIREBASE_PROJECT_ID, "FIREBASE_PROJECT_ID (with DTA_SCRIPTED_MODEL)");
  return true;
}

/** Startup check (next.config.ts, src/instrumentation.ts): throws on any unsafe switch. */
export function assertDevSwitchesSafe(env: DevEnv): void {
  serverEmulatorConfig(env);
  scriptedModelEnabled(env);
}
