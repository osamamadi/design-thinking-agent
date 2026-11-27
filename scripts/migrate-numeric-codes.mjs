#!/usr/bin/env node
// One-off migration to digits-only workshop codes and password rooms (docs/rooms-contract.md
// v2, "Migration v2").
//
//   node scripts/migrate-numeric-codes.mjs           DRY RUN (default): reads only, prints the plan
//   node scripts/migrate-numeric-codes.mjs --apply   writes it
//
// What --apply does:
//  - every workshop whose joinCode is not 6 digits gets a new unique 6-digit code:
//    joinCodes/{new} is created, joinCodes/{old} deleted, the workshop keeps previousJoinCode;
//  - every team without a `passwordSet` flag (made before rooms had passwords) gets
//    passwordSet: false (not open: nobody can join until a member or the admin sets a password);
//    its old room code moves to previousTeamCode (for the record, never shown) and the
//    `teamCode` field is removed;
//  - every teamCodes/* doc is deleted (the collection is gone);
//  - roomSummaries/{workshopId} is (re)built for every workshop (open: false for those rooms;
//    never any code, password or hash).
// Idempotent: workshops already on 6 digits and teams that already have `passwordSet` are
// skipped, so a second run only rebuilds the summaries.
//
// Reads FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY from .env.local (or the
// environment), like scripts/sample-artifacts.mjs. Plain Node 20+, Windows / macOS / Linux.
// Never calls Gemini.
import { randomInt } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { cert, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";

const ENV_FILE = fileURLToPath(new URL("../.env.local", import.meta.url));
const JOIN_LENGTH = 6;
const MAX_ATTEMPTS = 1000;
/** Firestore allows at most 500 writes per batch; stay below it. */
const BATCH_LIMIT = 400;

const isDigits = (value, length) =>
  typeof value === "string" && value.length === length && /^[0-9]+$/.test(value);

/** Same as firstName() in src/lib/data/rooms.ts. */
export const firstName = (name) =>
  String(name ?? "")
    .trim()
    .split(/\s+/)[0] ?? "";

function freeCode(length, taken, random) {
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    let code = "";
    for (let d = 0; d < length; d++) code += String(random(10));
    if (!taken.has(code)) {
      taken.add(code);
      return code;
    }
  }
  throw new Error(`No free ${length}-digit code after ${MAX_ATTEMPTS} attempts`);
}

const toMs = (value) => (typeof value === "number" ? value : 0);
const byCreated = (a, b) => toMs(a.createdAt) - toMs(b.createdAt) || a.id.localeCompare(b.id);

/** Same shape as roomOf() in src/lib/data/rooms.ts. */
function roomOf(team, open) {
  const members = Array.isArray(team.members) ? team.members : [];
  return {
    id: team.id,
    name: String(team.name ?? ""),
    firstNames: members.map((m) => firstName(m?.name)),
    memberCount: members.length,
    open,
  };
}

/** A team from before passwords: no boolean `passwordSet`. */
const needsMigration = (team) => typeof team.passwordSet !== "boolean";

/**
 * The plan (pure). `state` = { workshops, teams: [{ id, ...data }], joinCodeIds, teamCodeIds }.
 * `random(max)` -> integer in [0, max), injectable for tests.
 */
export function planMigration(state, random = (max) => randomInt(max)) {
  const takenJoin = new Set(state.joinCodeIds);
  for (const w of state.workshops) if (isDigits(w.joinCode, JOIN_LENGTH)) takenJoin.add(w.joinCode);
  const workshops = state.workshops
    .filter((w) => !isDigits(w.joinCode, JOIN_LENGTH))
    .map((w) => ({
      id: w.id,
      name: String(w.name ?? ""),
      oldCode: String(w.joinCode ?? ""),
      newCode: freeCode(JOIN_LENGTH, takenJoin, random),
    }));

  const teams = [...state.teams]
    .sort(byCreated)
    .filter(needsMigration)
    .map((t) => ({
      id: t.id,
      workshopId: String(t.workshopId ?? ""),
      name: String(t.name ?? ""),
      memberCount: Array.isArray(t.members) ? t.members.length : 0,
      /** "" when the team had no code. */
      oldCode: typeof t.teamCode === "string" ? t.teamCode : "",
      hasCodeField: Object.hasOwn(t, "teamCode"),
    }));

  // After the migration a room is open only when it already had a password.
  const summaries = state.workshops.map((w) => ({
    workshopId: w.id,
    rooms: state.teams
      .filter((t) => t.workshopId === w.id)
      .sort(byCreated)
      .map((t) => roomOf(t, t.passwordSet === true)),
  }));
  return { workshops, teams, deleteTeamCodes: [...state.teamCodeIds], summaries };
}

/** `reader.list(collection)` -> [{ id, data }] (a DocStore, or the Firestore reader below). */
export async function readState(reader) {
  const [workshops, teams, joinCodes, teamCodes] = await Promise.all(
    ["workshops", "teams", "joinCodes", "teamCodes"].map((c) => reader.list(c)),
  );
  const flat = (rows) => rows.map((row) => ({ ...row.data, id: row.id }));
  return {
    workshops: flat(workshops),
    teams: flat(teams),
    joinCodeIds: joinCodes.map((row) => row.id),
    teamCodeIds: teamCodes.map((row) => row.id),
  };
}

/**
 * `writer` = { create, set(path, data, { merge }), delete, deleteField(path, field), commit }:
 * the Firestore batcher below, or docStoreWriter(store) in tests.
 */
export async function applyPlan(writer, plan, now) {
  for (const w of plan.workshops) {
    await writer.create(`joinCodes/${w.newCode}`, { workshopId: w.id });
    await writer.set(
      `workshops/${w.id}`,
      { joinCode: w.newCode, previousJoinCode: w.oldCode },
      { merge: true },
    );
    if (w.oldCode && !w.oldCode.includes("/")) await writer.delete(`joinCodes/${w.oldCode}`);
  }
  for (const t of plan.teams) {
    const update = { passwordSet: false };
    if (t.oldCode) update.previousTeamCode = t.oldCode;
    await writer.set(`teams/${t.id}`, update, { merge: true });
    if (t.hasCodeField) await writer.deleteField(`teams/${t.id}`, "teamCode");
  }
  for (const id of plan.deleteTeamCodes) await writer.delete(`teamCodes/${id}`);
  for (const s of plan.summaries) {
    await writer.set(`roomSummaries/${s.workshopId}`, { rooms: s.rooms, updatedAt: now });
  }
  await writer.commit?.();
}

/** A writer over a DocStore (src/lib/data/store.ts), for tests against the memory store. */
export function docStoreWriter(store) {
  return {
    create: (path, data) => store.create(path, data),
    set: (path, data, options) => store.set(path, data, options),
    delete: (path) => store.delete(path),
    async deleteField(path, field) {
      const data = await store.get(path);
      if (!data || !Object.hasOwn(data, field)) return;
      const rest = { ...data };
      delete rest[field];
      await store.set(path, rest);
    },
  };
}

// ---------------------------------------------------------------- Firestore adapters

function loadEnvFile(file) {
  if (!existsSync(file)) return;
  const text = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const pattern =
    /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*("(?:[^"\\]|\\[\s\S])*"|'[^']*'|[^\n]*)/gm;
  for (const match of text.matchAll(pattern)) {
    const [, key, raw] = match;
    if (process.env[key] !== undefined) continue;
    let value = raw.trim();
    if (value.startsWith('"') || value.startsWith("'")) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, "");
    process.env[key] = value;
  }
}

const normalizePrivateKey = (raw) =>
  raw
    .trim()
    .replace(/^"([\s\S]*)"$/, "$1")
    .replace(/\\n/g, "\n");

function adminDb() {
  const { FIREBASE_PROJECT_ID: projectId, FIREBASE_CLIENT_EMAIL: clientEmail } = process.env;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;
  const missing = [
    !projectId && "FIREBASE_PROJECT_ID",
    !clientEmail && "FIREBASE_CLIENT_EMAIL",
    !privateKey && "FIREBASE_PRIVATE_KEY",
  ].filter(Boolean);
  if (missing.length > 0) {
    throw new Error(`Missing ${missing.join(", ")} (in .env.local or the environment).`);
  }
  const app = initializeApp({
    projectId,
    credential: cert({ projectId, clientEmail, privateKey: normalizePrivateKey(privateKey) }),
  });
  return { db: getFirestore(app), projectId };
}

const fromFirestore = (value) => {
  if (value instanceof Timestamp) return value.toMillis();
  if (Array.isArray(value)) return value.map(fromFirestore);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fromFirestore(v)]));
  }
  return value;
};

/** Read-only: the dry run uses nothing else. */
const firestoreReader = (db) => ({
  async list(collection) {
    const snap = await db.collection(collection).get();
    return snap.docs.map((doc) => ({ id: doc.id, data: fromFirestore(doc.data()) }));
  },
});

/** Writes in batches of BATCH_LIMIT; "*At" numbers become Timestamps. Used only with --apply. */
function firestoreWriter(db) {
  let batch = db.batch();
  let count = 0;
  const toFs = (data) =>
    Object.fromEntries(
      Object.entries(data).map(([k, v]) => [
        k,
        k.endsWith("At") && typeof v === "number" ? Timestamp.fromMillis(v) : v,
      ]),
    );
  const flushIfFull = async () => {
    if (++count < BATCH_LIMIT) return;
    await batch.commit();
    batch = db.batch();
    count = 0;
  };
  return {
    async create(path, data) {
      batch.create(db.doc(path), toFs(data));
      await flushIfFull();
    },
    async set(path, data, options) {
      batch.set(db.doc(path), toFs(data), { merge: options?.merge === true });
      await flushIfFull();
    },
    async delete(path) {
      batch.delete(db.doc(path));
      await flushIfFull();
    },
    async deleteField(path, field) {
      batch.update(db.doc(path), { [field]: FieldValue.delete() });
      await flushIfFull();
    },
    async commit() {
      if (count > 0) await batch.commit();
      count = 0;
    },
  };
}

function printPlan(plan) {
  console.log(`\nWorkshop join codes to change: ${plan.workshops.length}`);
  if (plan.workshops.length > 0) {
    console.table(
      plan.workshops.map((w) => ({ workshop: w.name, old: w.oldCode, new: w.newCode })),
    );
  }
  console.log(`Rooms to mark "no password yet" (passwordSet: false): ${plan.teams.length}`);
  if (plan.teams.length > 0) {
    console.table(
      plan.teams.map((t) => ({
        room: t.name,
        workshop: t.workshopId,
        members: t.memberCount,
        "old code kept as previousTeamCode": t.oldCode ? "yes" : "no",
      })),
    );
  }
  console.log(`teamCodes docs to delete: ${plan.deleteTeamCodes.length}`);
  console.log(`joinCodes docs to delete: ${plan.workshops.filter((w) => w.oldCode).length}`);
  const rooms = plan.summaries.reduce((sum, s) => sum + s.rooms.length, 0);
  const open = plan.summaries.reduce((sum, s) => sum + s.rooms.filter((r) => r.open).length, 0);
  console.log(
    `roomSummaries to (re)build: ${plan.summaries.length} (${rooms} rooms, ${open} open)`,
  );
}

async function main() {
  loadEnvFile(ENV_FILE);
  const apply = process.argv.includes("--apply");
  const { db, projectId } = adminDb();
  console.log(`Firebase project: ${projectId}`);
  console.log(`Mode: ${apply ? "APPLY (writes)" : "DRY RUN (reads only, nothing is written)"}`);
  const plan = planMigration(await readState(firestoreReader(db)));
  printPlan(plan);
  if (!apply) {
    console.log("\nDry run: nothing was written. Run again with --apply to write this plan.");
    return;
  }
  await applyPlan(firestoreWriter(db), plan, Date.now());
  console.log("\nDone: the plan above was written.");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
