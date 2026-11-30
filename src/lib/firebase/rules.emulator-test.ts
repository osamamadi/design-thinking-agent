// Security rules in the Firestore EMULATOR (docs/phase-5-contract.md "Tests"): browser clients,
// member or not, cannot read or write the brief. Run with `npm run test:rules` only: it starts the
// emulator with project id demo-dta (a "demo-" project never reaches a real Firebase project).
// Not part of `npm test` (the file name does not end in .test.ts). Uses the installed SDKs only:
// the Admin SDK seeds (it bypasses rules), the browser SDK with `mockUserToken` plays each user.
import { deleteApp as deleteAdminApp, initializeApp as initAdmin } from "firebase-admin/app";
import { getFirestore as getAdminFirestore } from "firebase-admin/firestore";
import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  setDoc,
  updateDoc,
  type Firestore,
} from "firebase/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const PROJECT_ID = "demo-dta";
const HOST = process.env.FIRESTORE_EMULATOR_HOST;

// Fail loudly: without the emulator these tests would prove nothing (or talk to a real project).
if (!HOST || !/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(HOST)) {
  throw new Error(
    "FIRESTORE_EMULATOR_HOST is not set to a local emulator. Run `npm run test:rules` (firebase emulators:exec).",
  );
}
const [host, port] = [
  HOST.slice(0, HOST.lastIndexOf(":")),
  Number(HOST.slice(HOST.lastIndexOf(":") + 1)),
];

const PROJECT = "projects/p1";
const BRIEF = "briefs/p1";
const VERSION = "briefs/p1/versions/v1";
const pointer = { versionId: "v1", versionNumber: 1, savedAt: 1, qualifies: true };
const brief = {
  versionId: "v1",
  versionNumber: 1,
  savedAt: 1,
  savedByUid: "member",
  savedByName: "Dana",
  customer: "ספריית הקמפוס",
  stakeholders: "",
  problems: "",
  findings: "״הכול סגור בשמונה״",
  unknowns: "",
  notes: "",
  source: "interviews",
};

const apps: FirebaseApp[] = [];
const clients = new Map<string, Firestore>();
/** One browser-SDK app per user (null = signed out), created once. */
function client(uid: string | null): Firestore {
  const name = `client-${uid ?? "anon"}`;
  const existing = clients.get(name);
  if (existing) return existing;
  const app = initializeApp({ projectId: PROJECT_ID, apiKey: "demo-key" }, name);
  apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(
    db,
    host,
    port,
    uid ? { mockUserToken: { user_id: uid, sub: uid } } : {},
  );
  clients.set(name, db);
  return db;
}

const admin = initAdmin({ projectId: PROJECT_ID }, "rules-seed");

beforeAll(async () => {
  const db = getAdminFirestore(admin);
  await db.doc(PROJECT).set({ memberIds: ["member"], teamId: "t1", title: "T", brief: pointer });
  await db.doc(BRIEF).set(brief);
  await db.doc(VERSION).set(brief);
});

afterAll(async () => {
  await Promise.all(apps.map((app) => deleteApp(app)));
  await deleteAdminApp(admin);
});

async function denied(action: Promise<unknown>): Promise<void> {
  await expect(action).rejects.toMatchObject({ code: "permission-denied" });
}

const users = [
  ["a team member", "member"],
  ["a signed-in non-member", "stranger"],
  ["a signed-out client", null],
] as const;

describe.each(users)("%s", (_label, uid) => {
  const db = client(uid);

  it("cannot get or list briefs/{id}", async () => {
    await denied(getDoc(doc(db, BRIEF)));
    await denied(getDocs(collection(db, "briefs")));
  });

  it("cannot get or list briefs/{id}/versions/{v}", async () => {
    await denied(getDoc(doc(db, VERSION)));
    await denied(getDocs(collection(db, BRIEF, "versions")));
  });

  it("cannot write briefs/{id} or its versions", async () => {
    await denied(setDoc(doc(db, BRIEF), { ...brief, customer: "hacked" }));
    await denied(setDoc(doc(db, "briefs/p1/versions/v2"), { ...brief, versionId: "v2" }));
    await denied(setDoc(doc(db, "briefs/p2"), brief));
  });

  it("cannot write projects/{id}.brief", async () => {
    await denied(updateDoc(doc(db, PROJECT), { brief: { ...pointer, qualifies: false } }));
    await denied(setDoc(doc(db, PROJECT), { brief: null }, { merge: true }));
  });
});

describe("control cases (the tests do not pass because everything fails)", () => {
  it("a member can still read the project, brief pointer included", async () => {
    const snap = await getDoc(doc(client("member"), PROJECT));
    expect(snap.exists()).toBe(true);
    expect(snap.data()?.brief).toEqual(pointer);
  });

  it("a non-member and a signed-out client cannot read the project", async () => {
    await denied(getDoc(doc(client("stranger"), PROJECT)));
    await denied(getDoc(doc(client(null), PROJECT)));
  });
});
