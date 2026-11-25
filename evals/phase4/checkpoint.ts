// The checkpoint of a real Phase 4 run (evals/reports/, git-ignored): every live turn is saved
// as soon as it is played, so a run stopped by the Gemini quota resumes where it stopped with the
// same command, replaying the saved turns without calling the model.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { RecordedTurn } from "./run";

export const REPORTS_DIR = fileURLToPath(new URL("../reports/", import.meta.url));
export const CHECKPOINT_FILE = path.join(REPORTS_DIR, "phase4-checkpoint.json");
export const REPORT_FILE = path.join(REPORTS_DIR, "phase4-gemini.txt");
/** The exact command of the real run (and of its resume). */
export const PHASE4_COMMAND = "npm run evals:phase4";

export interface Checkpoint {
  version: 1;
  /** Recorded turns per conversation key (`define/lazy-team`), in order. */
  conversations: Record<string, RecordedTurn[]>;
}

export const emptyCheckpoint = (): Checkpoint => ({ version: 1, conversations: {} });

export async function readCheckpoint(file = CHECKPOINT_FILE): Promise<Checkpoint> {
  let raw: string;
  try {
    raw = await readFile(file, "utf8");
  } catch {
    return emptyCheckpoint();
  }
  const data = JSON.parse(raw) as Partial<Checkpoint>;
  if (data.version !== 1 || typeof data.conversations !== "object" || !data.conversations) {
    throw new Error(`${file} is not a phase 4 checkpoint; delete it to start a fresh run`);
  }
  return { version: 1, conversations: data.conversations };
}

export async function writeCheckpoint(checkpoint: Checkpoint, file = CHECKPOINT_FILE) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(checkpoint, null, 2)}\n`, "utf8");
}

export async function deleteCheckpoint(file = CHECKPOINT_FILE) {
  await rm(file, { force: true });
}

export async function writeReport(text: string, file = REPORT_FILE) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text, "utf8");
}

/** The lines printed when a real run stops on a quota error. */
export function stopNotice(key: string, turn: number, error: string): string {
  return [
    `STOPPED: quota error (${error}) at ${key}, turn ${turn}. Nothing after it was sent to Gemini.`,
    `Every turn before it is saved in ${CHECKPOINT_FILE}.`,
    `Resume later (e.g. the next morning) with exactly: ${PHASE4_COMMAND}`,
  ].join("\n");
}
