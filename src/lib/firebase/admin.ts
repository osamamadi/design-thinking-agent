// Firebase Admin SDK (server only). Never import from client code (pulls Node-only SDKs).
//
// Always the real project, with a service account from FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL
// and FIREBASE_PRIVATE_KEY (see the README for the full list of environment variables).
import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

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
  return getApps().length > 0 ? getApp() : initializeApp(appOptions());
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp());
}
