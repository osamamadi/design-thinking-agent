#!/usr/bin/env node
// Local end-to-end test setup (docs/E2E-LOCAL.md). DEV ONLY: a demo project on the local Firebase
// emulators and the scripted model; never the real Firebase project, never Gemini, never .env.local's
// secrets (every variable the app reads is set here, and the shell value wins over .env.local).
// Works in PowerShell, cmd and POSIX shells.
//
//   node scripts/e2e-local.mjs emulators        start the Auth + Firestore emulators (Ctrl+C stops)
//   node scripts/e2e-local.mjs dev [port]       start `next dev` on a free port (default from 3020)
//   node scripts/e2e-local.mjs seed [url]       create the test accounts + an open workshop
//   node scripts/e2e-local.mjs reset            delete every account and document in the emulators
//   node scripts/e2e-local.mjs messages [file]  the scripted student messages, stage by stage
import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROJECT = "demo-dta";
const AUTH = "127.0.0.1:9099";
const FIRESTORE = "127.0.0.1:8080";
const STATE_FILE = path.join(ROOT, "node_modules", ".cache", "dta-e2e-local.json");

const EMULATOR_CONFIG = {
  firestore: { rules: "firestore.rules", indexes: "firestore.indexes.json" },
  emulators: {
    auth: { port: 9099, host: "127.0.0.1" },
    firestore: { port: 8080, host: "127.0.0.1", websocketPort: 9160 },
    hub: { port: 4410, host: "127.0.0.1" },
    logging: { port: 4510, host: "127.0.0.1" },
    ui: { enabled: false },
    singleProjectMode: true,
  },
};

/** The test accounts (Google accounts of the Auth emulator; emails are verified). */
const ACCOUNTS = [
  { email: "admin@e2e.test", name: "Admin E2E", role: "admin" },
  { email: "student1@e2e.test", name: "Dana", role: "student" },
  { email: "student2@e2e.test", name: "Yossi", role: "student" },
  { email: "student3@e2e.test", name: "Maya", role: "student" },
];
const ADMIN = ACCOUNTS[0];

function fail(message) {
  console.error(`e2e-local: ${message}`);
  process.exit(1);
}

if (process.env.NODE_ENV === "production") fail('refusing to run with NODE_ENV="production".');

/** Every variable the app reads, set for the dev server (no real value can leak in). */
function devEnv() {
  return {
    ...process.env,
    NODE_ENV: "development",
    NEXT_PUBLIC_USE_EMULATORS: "1",
    NEXT_PUBLIC_FIREBASE_API_KEY: "demo-api-key",
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: `${PROJECT}.firebaseapp.com`,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: `${PROJECT}.appspot.com`,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "0",
    NEXT_PUBLIC_FIREBASE_APP_ID: "demo-app-id",
    FIREBASE_PROJECT_ID: PROJECT,
    GCLOUD_PROJECT: PROJECT,
    // Dummies: with the emulator switch the Admin SDK never reads them (and needs none).
    FIREBASE_CLIENT_EMAIL: "e2e@demo-dta.invalid",
    FIREBASE_PRIVATE_KEY: "e2e-not-a-key",
    FIREBASE_AUTH_EMULATOR_HOST: AUTH,
    FIRESTORE_EMULATOR_HOST: FIRESTORE,
    DTA_SCRIPTED_MODEL: "1",
    // Dummies: the scripted model never reads them.
    GEMINI_API_KEY: "e2e-no-gemini",
    GEMINI_MODEL: "scripted",
    ADMIN_EMAILS: ADMIN.email,
  };
}

function portFree(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port, host);
  });
}

/** Free on IPv4 and on localhost (next dev listens on both). */
async function freePort(from) {
  for (let port = from; port < from + 100; port++) {
    if ((await portFree(port)) && (await portFree(port, "::1").catch(() => true))) return port;
  }
  return fail(`no free port between ${from} and ${from + 99}.`);
}

function run(command, args, env) {
  const child = spawn(command, args, { stdio: "inherit", shell: true, env, cwd: ROOT });
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => {});
  return new Promise((resolve) => child.on("exit", (code) => resolve(code ?? 1)));
}

async function emulators() {
  for (const [name, port] of [
    ["Auth", 9099],
    ["Firestore", 8080],
    ["hub", 4410],
  ]) {
    if (!(await portFree(port))) fail(`port ${port} (${name} emulator) is taken. Stop that first.`);
  }
  const env = { ...process.env };
  // A throw-away firebase project folder (git-ignored `.uds-*`, deleted on exit): a copy of the
  // rules and indexes plus a config with the UI off and the hub/logging ports moved (4000/4400/
  // 4500 are often held by other local projects). firebase-tools refuses rule files outside the
  // config's folder, hence the copies.
  const workDir = mkdtempSync(path.join(ROOT, ".uds-"));
  copyFileSync(path.join(ROOT, "firestore.rules"), path.join(workDir, "firestore.rules"));
  copyFileSync(
    path.join(ROOT, "firestore.indexes.json"),
    path.join(workDir, "firestore.indexes.json"),
  );
  const configFile = path.join(workDir, "firebase.json");
  writeFileSync(configFile, JSON.stringify(EMULATOR_CONFIG, null, 2));
  // Windows: the Firestore emulator's Java sockets fail under %LOCALAPPDATA% (see
  // scripts/test-rules.mjs); point them at the same folder in the project instead.
  if (process.platform === "win32" && !(env.JAVA_TOOL_OPTIONS ?? "").includes("unixdomain")) {
    const flag = `"-Djdk.net.unixdomain.tmpdir=${workDir}"`;
    env.JAVA_TOOL_OPTIONS = env.JAVA_TOOL_OPTIONS ? `${env.JAVA_TOOL_OPTIONS} ${flag}` : flag;
  }
  const code = await run(
    "npx",
    [
      "--no",
      "firebase",
      "emulators:start",
      "--only",
      "auth,firestore",
      "--project",
      PROJECT,
      "--config",
      JSON.stringify(configFile),
    ],
    env,
  );
  try {
    rmSync(workDir, { recursive: true, force: true, maxRetries: 3 });
  } catch (error) {
    console.warn(`Could not delete ${workDir}: ${error.message}`);
  }
  process.exit(code);
}

async function dev(portArg) {
  const port = portArg ? Number(portArg) : await freePort(3020);
  if (!Number.isInteger(port) || !(await portFree(port))) fail(`port ${portArg} is not free.`);
  mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify({ url: `http://localhost:${port}` }));
  console.log(
    `\ne2e-local: http://localhost:${port}  (second account: http://team.localhost:${port})`,
  );
  console.log("e2e-local: demo-dta on the emulators, scripted model. Never the real project.\n");
  process.exit(await run("npx", ["--no", "next", "dev", "-p", String(port)], devEnv()));
}

/** Signs in (and on first use creates) a Google account of the Auth emulator. */
async function emulatorSignIn(account) {
  const idToken = JSON.stringify({
    sub: `e2e-${account.email}`, // same as window.__dtaE2E.signIn (src/lib/firebase/client.ts)
    email: account.email,
    email_verified: true,
    name: account.name,
  });
  const res = await fetch(
    `http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo-api-key`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestUri: "http://localhost",
        postBody: `id_token=${encodeURIComponent(idToken)}&providerId=google.com`,
        returnSecureToken: true,
        returnIdpCredential: true,
      }),
    },
  ).catch(() => fail(`the Auth emulator does not answer on ${AUTH}. Run the emulators first.`));
  const body = await res.json();
  if (!res.ok || !body.idToken) fail(`emulator sign-in failed for ${account.email}`);
  return body.idToken;
}

async function api(url, token, method, body) {
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => fail(`the dev server does not answer on ${url}. Run \`npm run e2e:dev\` first.`));
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.ok === false)
    fail(`${method} ${url} answered ${res.status} ${JSON.stringify(json)}`);
  return json;
}

function savedUrl() {
  try {
    return JSON.parse(readFileSync(STATE_FILE, "utf8")).url;
  } catch {
    return null;
  }
}

async function seed(urlArg) {
  const base = (urlArg ?? savedUrl() ?? "").replace(/\/$/, "");
  if (!base) fail("no dev server URL. Start `npm run e2e:dev` first or pass the URL.");
  const host = new URL(base).hostname;
  if (!["localhost", "127.0.0.1"].includes(host)) fail("seed only talks to a local dev server.");
  const tokens = {};
  for (const account of ACCOUNTS) tokens[account.email] = await emulatorSignIn(account);
  for (const account of ACCOUNTS)
    await api(`${base}/api/session`, tokens[account.email], "POST", {});
  const name = `E2E workshop ${new Date().toISOString().slice(0, 16).replace("T", " ")}`;
  const { workshop } = await api(`${base}/api/admin/workshops`, tokens[ADMIN.email], "POST", {
    name,
  });
  console.log("\nTest accounts (Google accounts of the Auth emulator, no password):");
  for (const a of ACCOUNTS) console.log(`  ${a.role.padEnd(7)} ${a.email.padEnd(20)} ${a.name}`);
  console.log(`\nWorkshop "${workshop.name}" is open. Join code: ${workshop.joinCode}`);
  console.log(`Join link: ${base}/join/${workshop.joinCode}\n`);
}

async function reset() {
  const calls = [
    `http://${AUTH}/emulator/v1/projects/${PROJECT}/accounts`,
    `http://${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`,
  ];
  for (const url of calls) {
    const res = await fetch(url, { method: "DELETE" }).catch(() =>
      fail(`the emulators do not answer (${url}).`),
    );
    if (!res.ok) fail(`DELETE ${url} answered ${res.status}`);
  }
  console.log(`e2e-local: every account and document of ${PROJECT} was deleted (emulators only).`);
}

const SCRIPT_FILES = [
  ["empathy", "empathy/conversations/diligent-student.json"],
  ["define", "define/conversations/diligent-team.json"],
  ["ideate-divergent", "ideate-divergent/conversations/diligent-team.json"],
  ["ideate-convergent", "ideate-convergent/conversations/diligent-team.json"],
  ["prototype", "prototype/conversations/diligent-team.json"],
  ["test", "test/conversations/diligent-team.json"],
];

function messages(outFile) {
  const lines = [
    "# Scripted student messages (paste in order; the scripted model answers these)",
    "",
  ];
  for (const [stage, file] of SCRIPT_FILES) {
    const script = JSON.parse(readFileSync(path.join(ROOT, "evals", file), "utf8"));
    lines.push(`## ${stage}`, "");
    script.messages.forEach((m, i) => lines.push(`${i + 1}. ${m}`));
    lines.push("");
  }
  const text = lines.join("\n");
  if (outFile) {
    writeFileSync(outFile, text, "utf8");
    console.log(`e2e-local: wrote ${outFile}`);
  } else process.stdout.write(text);
}

const [command, arg] = process.argv.slice(2);
const commands = { emulators, dev, seed, reset, messages };
if (!commands[command]) fail(`unknown command. Use one of: ${Object.keys(commands).join(", ")}.`);
await commands[command](arg);
