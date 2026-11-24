// Firebase Admin SDK (server only). With the emulators, FIREBASE_AUTH_EMULATOR_HOST and
// FIRESTORE_EMULATOR_HOST (from .env.local) make the SDK talk to them; no credentials needed.
// Never import from client code (pulls Node-only SDKs).
import { getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

export const DEFAULT_PROJECT_ID = "demo-design-thinking-agent";

function projectId(): string {
  return (
    process.env.GCLOUD_PROJECT || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID
  );
}

/** Reuses the existing app (dev HMR re-evaluates modules, the SDK registry survives). */
export function getAdminApp(): App {
  return getApps().length > 0 ? getApp() : initializeApp({ projectId: projectId() });
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp());
}

export function usingEmulators(): boolean {
  return Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
}
