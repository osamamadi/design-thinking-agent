#!/usr/bin/env node
// One-off cleanup (Phase 3): deletes the old per-user test conversations
// `users/{uid}/conversations/{id}` and everything under them (messages). Nothing reads them any
// more; workshops, teams and projects are NOT touched, and neither are the user docs.
//
// Dry run by default: it only COUNTS what it would delete. Pass --yes to delete.
//   node scripts/delete-old-conversations.mjs          (count only)
//   node scripts/delete-old-conversations.mjs --yes    (delete)
//
// Reads FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY from .env.local
// (or from the environment). Plain Node 20+, works on Windows, macOS and Linux.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { cert, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const ENV_FILE = fileURLToPath(new URL("../.env.local", import.meta.url));
const DELETE = process.argv.includes("--yes");

/** Minimal .env parser: KEY=value, optional quotes (double-quoted values may span lines). */
function loadEnvFile(file) {
  if (!existsSync(file)) return;
  const text = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const pattern =
    /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*("(?:[^"\\]|\\[\s\S])*"|'[^']*'|[^\n]*)/gm;
  for (const match of text.matchAll(pattern)) {
    const [, key, raw] = match;
    if (process.env[key] !== undefined) continue; // the real environment wins
    let value = raw.trim();
    if (value.startsWith('"') || value.startsWith("'")) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, "");
    process.env[key] = value;
  }
}

/** Same normalisation as src/lib/firebase/admin.ts (literal "\n", surrounding quotes). */
function normalizePrivateKey(raw) {
  return raw
    .trim()
    .replace(/^"([\s\S]*)"$/, "$1")
    .replace(/\\n/g, "\n");
}

function adminDb() {
  const { FIREBASE_PROJECT_ID: projectId, FIREBASE_CLIENT_EMAIL: clientEmail } = process.env;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;
  const missing = [
    !projectId && "FIREBASE_PROJECT_ID",
    !clientEmail && "FIREBASE_CLIENT_EMAIL",
    !privateKey && "FIREBASE_PRIVATE_KEY",
  ].filter(Boolean);
  if (missing.length > 0) {
    // Names only, never values.
    throw new Error(`Missing ${missing.join(", ")} (in .env.local or the environment).`);
  }
  const app = initializeApp({
    projectId,
    credential: cert({ projectId, clientEmail, privateKey: normalizePrivateKey(privateKey) }),
  });
  return { db: getFirestore(app), projectId };
}

async function main() {
  loadEnvFile(ENV_FILE);
  const { db, projectId } = adminDb();
  console.log(`Project: ${projectId}`);
  console.log(DELETE ? "Mode: DELETE (--yes)" : "Mode: dry run (count only; pass --yes to delete)");

  // listDocuments() also returns user docs that only exist as a parent of subcollections.
  const users = await db.collection("users").listDocuments();
  let usersWithConversations = 0;
  let conversations = 0;
  let messages = 0;

  for (const user of users) {
    const refs = await user.collection("conversations").listDocuments();
    if (refs.length === 0) continue;
    usersWithConversations++;
    for (const ref of refs) {
      conversations++;
      const count = await ref.collection("messages").count().get();
      messages += count.data().count;
      if (DELETE) await db.recursiveDelete(ref);
    }
  }

  const verb = DELETE ? "Deleted" : "Would delete";
  console.log(
    `${verb} ${conversations} conversation(s) with ${messages} message(s) ` +
      `of ${usersWithConversations} user(s) (out of ${users.length} user doc(s)).`,
  );
  if (!DELETE && conversations > 0) console.log("Run again with --yes to delete them.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
