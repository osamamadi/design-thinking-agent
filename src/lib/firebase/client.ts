// Firebase JS SDK for the browser. Lazily initialised (never at import time, so it is safe
// to import from modules that are also evaluated during prerendering) and safe against
// double init / HMR: the app comes from the SDK registry and emulator wiring is guarded.
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";

const DEFAULT_PROJECT_ID = "demo-design-thinking-agent";

// NEXT_PUBLIC_* must be read with literal property access so Next can inline them.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "demo-api-key",
  authDomain:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || `${DEFAULT_PROJECT_ID}.firebaseapp.com`,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "demo-app-id",
};
const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === "true";
const authEmulatorHost = process.env.NEXT_PUBLIC_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
const firestoreEmulatorHost = process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";

interface EmulatorFlags {
  auth?: boolean;
  firestore?: boolean;
}
const globalFlags = globalThis as typeof globalThis & { __dtaEmulators?: EmulatorFlags };
const flags = (): EmulatorFlags => (globalFlags.__dtaEmulators ??= {});

function splitHost(hostPort: string): [string, number] {
  const index = hostPort.lastIndexOf(":");
  return [hostPort.slice(0, index), Number(hostPort.slice(index + 1))];
}

export function getClientApp(): FirebaseApp {
  return getApps().length > 0 ? getApp() : initializeApp(config);
}

export function getClientAuth(): Auth {
  const auth = getAuth(getClientApp());
  if (useEmulators && !flags().auth) {
    flags().auth = true;
    connectAuthEmulator(auth, `http://${authEmulatorHost}`, { disableWarnings: true });
  }
  return auth;
}

export function getClientDb(): Firestore {
  const db = getFirestore(getClientApp());
  if (useEmulators && !flags().firestore) {
    flags().firestore = true;
    const [host, port] = splitHost(firestoreEmulatorHost);
    connectFirestoreEmulator(db, host, port);
  }
  return db;
}
