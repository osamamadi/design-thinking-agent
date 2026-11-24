// Server only: reads `prompts/**` once per server instance (module-level cache).
// next.config.ts `outputFileTracingIncludes` ships these files with the /api/chat function.
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { PromptFileReader } from "./build";

/** Caches each file's contents; a failed read is not cached, so the next turn retries. */
export function createCachedReader(read: PromptFileReader): PromptFileReader {
  const cache = new Map<string, Promise<string>>();
  return (relativePath) => {
    let pending = cache.get(relativePath);
    if (!pending) {
      pending = read(relativePath);
      cache.set(relativePath, pending);
      pending.catch(() => cache.delete(relativePath));
    }
    return pending;
  };
}

const PROMPTS_DIR = () => path.join(process.cwd(), "prompts");

/** Rejects paths that would leave the prompts folder (defensive; names come from code). */
function resolvePromptPath(relativePath: string): string {
  const root = PROMPTS_DIR();
  const full = path.resolve(root, relativePath);
  if (!full.startsWith(root + path.sep)) throw new Error("Prompt path outside prompts/");
  return full;
}

export const readPromptFile: PromptFileReader = createCachedReader(async (relativePath) =>
  readFile(resolvePromptPath(relativePath), "utf8"),
);
