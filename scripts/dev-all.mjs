// Starts the Firebase emulators (Auth + Firestore) and the Next.js dev server together.
// Plain Node, no extra dependency; runs the same on Windows (PowerShell), macOS and Linux.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const PROJECT_ID = "demo-design-thinking-agent";
const DATA_DIR = ".emulator-data";
const PORTS = [9099, 8080]; // auth, firestore (must match firebase.json)

function fail(message) {
  console.error(`\n[dev:all] ${message}\n`);
  process.exit(1);
}

function resolveBin(pkg, relative) {
  try {
    return path.join(path.dirname(require.resolve(`${pkg}/package.json`)), relative);
  } catch {
    return fail(`Cannot find "${pkg}". Run "npm install" first.`);
  }
}

function checkJava() {
  const result = spawnSync("java", ["-version"], { encoding: "utf8", shell: false });
  if (result.error || result.status !== 0) {
    fail(
      "Java was not found. The Firebase emulators need Java 11 or newer.\n" +
        "Install it (for example from https://adoptium.net), reopen the terminal and try again.",
    );
  }
}

function waitForPort(port, timeoutMs = 120_000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const socket = net.connect({ port, host: "127.0.0.1" });
      socket.once("connect", () => {
        socket.destroy();
        resolve();
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() - started > timeoutMs) reject(new Error(`Port ${port} did not open`));
        else setTimeout(attempt, 500);
      });
    };
    attempt();
  });
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: "127.0.0.1" });
    socket.once("connect", () => {
      socket.destroy();
      resolve(false);
    });
    socket.once("error", () => {
      socket.destroy();
      resolve(true);
    });
  });
}

async function checkPortsFree() {
  // UI port too: the emulators refuse to start when it is taken (must match firebase.json).
  const required = { 9099: "Auth emulator", 8080: "Firestore emulator", 4000: "Emulator UI" };
  const taken = [];
  for (const [port, name] of Object.entries(required)) {
    if (!(await isPortFree(Number(port)))) taken.push(`${port} (${name})`);
  }
  if (taken.length > 0) {
    fail(
      `Port(s) already in use: ${taken.join(", ")}.\n` +
        "Another emulator or dev server is probably running. Stop it and try again.",
    );
  }
}

const children = [];
let shuttingDown = false;

function run(label, args) {
  const child = spawn(process.execPath, args, { cwd: root, stdio: "inherit", env: process.env });
  child.label = label;
  children.push(child);
  child.on("exit", (code) => {
    if (!shuttingDown) {
      console.error(`\n[dev:all] ${label} stopped (exit ${code}). Shutting down.`);
      shutdown(code ?? 1);
    }
  });
  return child;
}

function forceKill(child) {
  if (child.exitCode !== null || child.pid === undefined) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill("SIGKILL");
  }
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  // Ctrl+C is delivered to the whole console group, so children usually stop on their own
  // (this lets the emulators export their data). Force-kill anything still alive after 30s.
  for (const child of children) if (child.exitCode === null) child.kill("SIGINT");
  const timer = setTimeout(() => {
    children.forEach(forceKill);
    process.exit(code);
  }, 30_000);
  const poll = setInterval(() => {
    if (children.every((c) => c.exitCode !== null)) {
      clearTimeout(timer);
      clearInterval(poll);
      process.exit(code);
    }
  }, 200);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

checkJava();
await checkPortsFree();
const firebaseBin = resolveBin("firebase-tools", "lib/bin/firebase.js");
const nextBin = resolveBin("next", "dist/bin/next");

const emulatorArgs = [
  firebaseBin,
  "emulators:start",
  "--only",
  "auth,firestore",
  "--project",
  PROJECT_ID,
  "--export-on-exit",
  DATA_DIR,
];
if (existsSync(path.join(root, DATA_DIR))) emulatorArgs.push("--import", DATA_DIR);

console.log("[dev:all] Starting Firebase emulators (Auth 9099, Firestore 8080, UI 4000)...");
run("firebase emulators", emulatorArgs);

try {
  await Promise.all(PORTS.map((port) => waitForPort(port)));
} catch (error) {
  fail(`Emulators did not start: ${error.message}`);
}

console.log("[dev:all] Emulators ready. Starting Next.js on http://localhost:3000 ...");
run("next dev", [nextBin, "dev"]);
