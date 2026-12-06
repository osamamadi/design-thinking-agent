#!/usr/bin/env node
// One-off sync for closing workshops (docs/must-list-contract.md A2). Closing a workshop now also
// writes `workshopClosed` on every team doc of the workshop (the students' team listener moves
// them to the end screen and the server refuses chat). Workshops closed BEFORE that change have
// teams without the flag: this script writes it.
//
//   node scripts/sync-workshop-closed.mjs           DRY RUN (default): reads only, prints the plan
//   node scripts/sync-workshop-closed.mjs --apply   writes it (the owner / Team Lead only)
//
// What --apply does: every team whose workshop is closed gets `workshopClosed: true`; a team that
// says `workshopClosed: true` while its workshop is open gets `false` (repair). Nothing else on the
// team doc changes (merge writes). Idempotent: a second run plans nothing.
//
// Reads FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY from .env.local (or the
// environment), like scripts/migrate-numeric-codes.mjs. Plain Node 20+, Windows / macOS / Linux.
// Never calls Gemini.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { cert, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const ENV_FILE = fileURLToPath(new URL("../.env.local", import.meta.url));
/** Firestore allows at most 500 writes per batch; stay below it. */
const BATCH_LIMIT = 400;

/**
 * The plan (pure). `state` = { workshops: [{ id, status, name }], teams: [{ id, workshopId, ... }] }.
 * Returns the team updates, oldest workshop name first for the printout.
 */
export function planSync(state) {
  const closed = new Map(state.workshops.map((w) => [w.id, w.status === "closed"]));
  const names = new Map(state.workshops.map((w) => [w.id, String(w.name ?? "")]));
  return state.teams
    .filter((t) => closed.has(t.workshopId))
    .flatMap((t) => {
      const want = closed.get(t.workshopId) === true;
      const has = t.workshopClosed === true;
      return want === has
        ? []
        : [
            {
              id: t.id,
              workshopId: String(t.workshopId),
              workshop: names.get(t.workshopId) ?? "",
              room: String(t.name ?? ""),
              workshopClosed: want,
            },
          ];
    })
    .sort((a, b) => a.workshopId.localeCompare(b.workshopId) || a.id.localeCompare(b.id));
}

/** `reader.list(collection)` -> [{ id, data }] (a DocStore, or the Firestore reader below). */
export async function readState(reader) {
  const [workshops, teams] = await Promise.all(["workshops", "teams"].map((c) => reader.list(c)));
  const flat = (rows) => rows.map((row) => ({ ...row.data, id: row.id }));
  return { workshops: flat(workshops), teams: flat(teams) };
}

/** `writer` = { set(path, data, { merge }), commit? }: the Firestore batcher, or a DocStore in tests. */
export async function applySync(writer, plan) {
  for (const t of plan) {
    await writer.set(`teams/${t.id}`, { workshopClosed: t.workshopClosed }, { merge: true });
  }
  await writer.commit?.();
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

/** Read-only: the dry run uses nothing else. Only the fields the plan needs. */
const firestoreReader = (db) => ({
  async list(collection) {
    const snap = await db.collection(collection).get();
    return snap.docs.map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        data: { name: d.name, status: d.status, workshopId: d.workshopId, workshopClosed: d.workshopClosed },
      };
    });
  },
});

/** Merge writes in batches of BATCH_LIMIT. Used only with --apply. */
function firestoreWriter(db) {
  let batch = db.batch();
  let count = 0;
  return {
    async set(path, data, options) {
      batch.set(db.doc(path), data, { merge: options?.merge === true });
      if (++count < BATCH_LIMIT) return;
      await batch.commit();
      batch = db.batch();
      count = 0;
    },
    async commit() {
      if (count > 0) await batch.commit();
      count = 0;
    },
  };
}

function printPlan(plan) {
  const closing = plan.filter((t) => t.workshopClosed).length;
  console.log(`\nRooms to mark workshopClosed: true: ${closing}`);
  console.log(`Rooms to repair to workshopClosed: false (their workshop is open): ${plan.length - closing}`);
  if (plan.length > 0) {
    console.table(
      plan.map((t) => ({ workshop: t.workshop, room: t.room, workshopClosed: t.workshopClosed })),
    );
  }
}

async function main() {
  loadEnvFile(ENV_FILE);
  const apply = process.argv.includes("--apply");
  const { db, projectId } = adminDb();
  console.log(`Firebase project: ${projectId}`);
  console.log(`Mode: ${apply ? "APPLY (writes)" : "DRY RUN (reads only, nothing is written)"}`);
  const plan = planSync(await readState(firestoreReader(db)));
  printPlan(plan);
  if (!apply) {
    console.log("\nDry run: nothing was written. Run again with --apply to write this plan.");
    return;
  }
  await applySync(firestoreWriter(db), plan);
  console.log("\nDone: the plan above was written.");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
