// Security rules in the Firestore EMULATOR (docs/phase-5-contract.md "Tests"): browser clients,
// member or not, cannot read, write or delete the brief or the questionnaire answers
// (docs/must-list-contract.md A3); a member reads the team's `workshopClosed` but cannot write it. Run with `npm run test:rules` only: it starts the
// emulator with project id demo-dta (a "demo-" project never reaches a real Firebase project).
// Not part of `npm test` (the file name does not end in .test.ts). Uses the installed SDKs only:
// the Admin SDK seeds (it bypasses rules), the browser SDK with `mockUserToken` plays each user.
import { deleteApp as deleteAdminApp, initializeApp as initAdmin } from "firebase-admin/app";
import { getFirestore as getAdminFirestore } from "firebase-admin/firestore";
import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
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
const TEAM = "teams/t1";
const QUESTIONNAIRE = "questionnaires/w1_member";
const answers = {
  workshopId: "w1",
  uid: "member",
  teamId: "t1",
  answers: { q1: "agree" },
  submittedAt: 1,
  source: "test",
};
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
  await db.doc(TEAM).set({ workshopId: "w1", memberIds: ["member"], workshopClosed: true });
  await db.doc(QUESTIONNAIRE).set(answers);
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

  it("cannot delete briefs/{id} or briefs/{id}/versions/{v}", async () => {
    await denied(deleteDoc(doc(db, BRIEF)));
    await denied(deleteDoc(doc(db, VERSION)));
  });

  it("cannot get, list, write or delete questionnaires/{id} (its own included)", async () => {
    await denied(getDoc(doc(db, QUESTIONNAIRE)));
    await denied(getDocs(collection(db, "questionnaires")));
    await denied(setDoc(doc(db, QUESTIONNAIRE), { ...answers, answers: { q1: "disagree" } }));
    await denied(setDoc(doc(db, "questionnaires/w1_new"), answers));
    await denied(deleteDoc(doc(db, QUESTIONNAIRE)));
  });

  it("cannot write teams/{id}.workshopClosed", async () => {
    await denied(updateDoc(doc(db, TEAM), { workshopClosed: false }));
    await denied(setDoc(doc(db, TEAM), { workshopClosed: false }, { merge: true }));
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

  it("a member reads the team doc, workshopClosed included; others cannot", async () => {
    const snap = await getDoc(doc(client("member"), TEAM));
    expect(snap.data()?.workshopClosed).toBe(true);
    await denied(getDoc(doc(client("stranger"), TEAM)));
    await denied(getDoc(doc(client(null), TEAM)));
  });

  it("the seeded questionnaire and brief still exist (the denials above changed nothing)", async () => {
    const db = getAdminFirestore(admin);
    expect((await db.doc(QUESTIONNAIRE).get()).data()).toEqual(answers);
    expect((await db.doc(BRIEF).get()).exists).toBe(true);
    expect((await db.doc(VERSION).get()).exists).toBe(true);
    expect((await db.doc(TEAM).get()).data()?.workshopClosed).toBe(true);
  });

  it("a non-member and a signed-out client cannot read the project", async () => {
    await denied(getDoc(doc(client("stranger"), PROJECT)));
    await denied(getDoc(doc(client(null), PROJECT)));
  });
});
