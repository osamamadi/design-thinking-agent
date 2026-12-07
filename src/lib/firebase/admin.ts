// Firebase Admin SDK (server only). Never import from client code (pulls Node-only SDKs).
//
// The real project, with a service account from FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and
// FIREBASE_PRIVATE_KEY (see the README for the full list of environment variables). Dev only: with
// NEXT_PUBLIC_USE_EMULATORS=1 it is a demo project on the local emulators instead, and the service
// account variables are never read (src/lib/firebase/dev-switches.ts, docs/E2E-LOCAL.md).
import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { serverEmulatorConfig } from "./dev-switches";

/** A private key pasted into an env file / Vercel often holds literal "\n" and surrounding quotes. */
export function normalizePrivateKey(raw: string): string {
  return raw
    .trim()
    .replace(/^"([\s\S]*)"$/, "$1")
    .replace(/\\n/g, "\n");
}

function appOptions(): { projectId: string; credential: ReturnType<typeof cert> } {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;
  const missing = [
    !projectId && "FIREBASE_PROJECT_ID",
    !clientEmail && "FIREBASE_CLIENT_EMAIL",
    !privateKey && "FIREBASE_PRIVATE_KEY",
  ].filter(Boolean);
  if (!projectId || !clientEmail || !privateKey) {
    // Names only, never values. This reaches the server log; the client only sees a mapped code.
    throw new Error(`Firebase Admin is not configured: missing ${missing.join(", ")}.`);
  }
  return {
    projectId,
    credential: cert({ projectId, clientEmail, privateKey: normalizePrivateKey(privateKey) }),
  };
}

/** Reuses the existing app (dev HMR re-evaluates modules, the SDK registry survives). */
export function getAdminApp(): App {
  if (getApps().length > 0) return getApp();
  // Throws when the switch is on but unsafe (production, real project, non-local hosts).
  const emulators = serverEmulatorConfig(process.env);
  // The Admin SDK finds the emulators through FIREBASE_AUTH_EMULATOR_HOST / FIRESTORE_EMULATOR_HOST.
  if (emulators) return initializeApp({ projectId: emulators.projectId });
  return initializeApp(appOptions());
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp());
}
