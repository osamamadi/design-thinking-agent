// Firebase JS SDK for the browser. Lazily initialised (never at import time, so it is safe
// to import from modules that are also evaluated during prerendering) and safe against
// double init / HMR: the app comes from the SDK registry.
//
// Dev only: with NEXT_PUBLIC_USE_EMULATORS=1 the app is a demo project on the local Auth and
// Firestore emulators (src/lib/firebase/dev-switches.ts, docs/E2E-LOCAL.md). It throws in
// production or with a non-demo project id; with the switch off nothing here changes.
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  signInWithCredential,
  type Auth,
} from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { clientEmulatorConfig, type ClientEmulatorConfig } from "./dev-switches";

// NEXT_PUBLIC_* must be read with literal property access so Next can inline them.
// These are the public web-app settings of the Firebase project (not secrets).
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/** null unless the emulator switch is on (then validated: throws when unsafe). */
function emulators(): ClientEmulatorConfig | null {
  return clientEmulatorConfig({
    useEmulators: process.env.NEXT_PUBLIC_USE_EMULATORS,
    nodeEnv: process.env.NODE_ENV,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  });
}

// connect*Emulator may run only once per instance, before first use; module state is lost on HMR
// while the SDK instances survive, so the marks live on globalThis.
const connected = globalThis as typeof globalThis & {
  __dtaAuthEmulator?: boolean;
  __dtaFirestoreEmulator?: boolean;
  __dtaE2E?: { signIn: (email: string, name?: string) => Promise<string> };
};

export function getClientApp(): FirebaseApp {
  if (getApps().length > 0) return getApp();
  emulators(); // refuse an unsafe switch before anything is created
  return initializeApp(config);
}

export function getClientAuth(): Auth {
  const auth = getAuth(getClientApp());
  const emu = emulators();
  if (emu && !connected.__dtaAuthEmulator) {
    connected.__dtaAuthEmulator = true;
    connectAuthEmulator(auth, emu.authUrl, { disableWarnings: true });
    exposeTestSignIn(auth);
  }
  return auth;
}

export function getClientDb(): Firestore {
  const db = getFirestore(getClientApp());
  const emu = emulators();
  if (emu && !connected.__dtaFirestoreEmulator) {
    connected.__dtaFirestoreEmulator = true;
    connectFirestoreEmulator(db, emu.firestoreHost, emu.firestorePort);
  }
  return db;
}

/**
 * Emulator only: `await window.__dtaE2E.signIn("student1@e2e.test", "Dana")` in the browser
 * console signs in as a Google account of the Auth emulator (an unsigned fake Google token, which
 * only the emulator accepts). The same account the emulator's own Google popup would create.
 */
function exposeTestSignIn(auth: Auth): void {
  if (typeof window === "undefined") return;
  connected.__dtaE2E = {
    async signIn(email: string, name?: string) {
      const token = JSON.stringify({
        sub: `e2e-${email.toLowerCase()}`,
        email: email.toLowerCase(),
        email_verified: true,
        name: name ?? email.split("@")[0],
      });
      const result = await signInWithCredential(auth, GoogleAuthProvider.credential(token));
      return result.user.uid;
    },
  };
}
