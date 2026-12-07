// The student messages of the local end-to-end walk (docs/E2E-LOCAL.md), stage by stage: the
// diligent conversation of every stage (Empathy: diligent-student; the others: diligent-team).
// The scripted model (src/lib/gemini/scripted.ts) answers exactly these messages with the scripts'
// own replies and tool calls. scripts/e2e-local.mjs `messages` prints the same list.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { StageId } from "@/lib/types";

export const E2E_EVALS_DIR = fileURLToPath(new URL("../", import.meta.url));

export const E2E_SCRIPT_FILES: readonly { stage: StageId; file: string }[] = [
  { stage: "empathy", file: "empathy/conversations/diligent-student.json" },
  { stage: "define", file: "define/conversations/diligent-team.json" },
  { stage: "ideate-divergent", file: "ideate-divergent/conversations/diligent-team.json" },
  { stage: "ideate-convergent", file: "ideate-convergent/conversations/diligent-team.json" },
  { stage: "prototype", file: "prototype/conversations/diligent-team.json" },
  { stage: "test", file: "test/conversations/diligent-team.json" },
];

export async function e2eMessages(
  root = E2E_EVALS_DIR,
): Promise<{ stage: StageId; messages: string[] }[]> {
  return Promise.all(
    E2E_SCRIPT_FILES.map(async ({ stage, file }) => {
      const raw = JSON.parse(await readFile(path.join(root, file), "utf8")) as {
        messages: string[];
      };
      return { stage, messages: raw.messages };
    }),
  );
}
