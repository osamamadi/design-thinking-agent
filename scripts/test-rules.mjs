#!/usr/bin/env node
// Runs the Firestore rules tests against the emulator (`npm run test:rules`).
//
// Windows only: the Firestore emulator (Java 16+) opens its internal NIO pipes as Unix domain
// sockets in the folder named by `jdk.net.unixdomain.tmpdir` (default: %TEMP%). On some machines
// a socket under %LOCALAPPDATA% (which holds %TEMP%) can be created but not connected to
// ("Unable to establish loopback connection ... UnixDomainSockets.connect Invalid argument"),
// and the emulator exits with code 1. So this script points that setting at a fresh folder in
// the project, adds it to any JAVA_TOOL_OPTIONS already set, and deletes the folder afterwards.
// If JAVA_TOOL_OPTIONS already sets jdk.net.unixdomain.tmpdir, it is left alone.
// On macOS/Linux nothing changes.

import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import path from "node:path";

const COMMAND =
  'firebase emulators:exec --only firestore --project demo-dta "vitest run --config vitest.rules.config.ts"';
const SETTING = "jdk.net.unixdomain.tmpdir";

const env = { ...process.env };
let socketDir = null;

if (process.platform === "win32" && !(env.JAVA_TOOL_OPTIONS ?? "").includes(SETTING)) {
  socketDir = mkdtempSync(path.join(process.cwd(), ".uds-"));
  // Quoted: the project path may contain spaces (Java 9+ reads quotes in JAVA_TOOL_OPTIONS).
  const flag = `"-D${SETTING}=${socketDir}"`;
  env.JAVA_TOOL_OPTIONS = env.JAVA_TOOL_OPTIONS ? `${env.JAVA_TOOL_OPTIONS} ${flag}` : flag;
}

function cleanUp() {
  if (!socketDir) return;
  try {
    rmSync(socketDir, { recursive: true, force: true, maxRetries: 3 });
  } catch (error) {
    console.warn(`Could not delete ${socketDir}: ${error.message}`);
  }
  socketDir = null;
}

const child = spawn(COMMAND, { stdio: "inherit", shell: true, env });

// Ctrl+C reaches the child too (same console); just wait for it to stop, then clean up.
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => {});

child.on("error", (error) => {
  console.error(error.message);
  cleanUp();
  process.exit(1);
});

child.on("exit", (code, signal) => {
  cleanUp();
  process.exit(code ?? (signal ? 1 : 0));
});
