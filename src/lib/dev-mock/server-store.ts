// Server only. The in-memory "Firestore" of the dev mock mode, shared by /api/chat and
// /api/dev-mock. It lives on globalThis so hot reloads do not wipe it; it is emptied when the
// dev server restarts. It is the same DocStore the unit tests use, so all repository code
// (turns, badges, XP) runs unchanged.
import { createMemoryStore, type MemoryStore } from "@/lib/data/memory-store";
import { isDevMock } from "./enabled";

const KEY = "__designThinkingDevMockStore__";

export function getDevMockStore(): MemoryStore {
  if (!isDevMock()) throw new Error("Dev mock mode is not enabled");
  const holder = globalThis as unknown as Record<string, MemoryStore | undefined>;
  return (holder[KEY] ??= createMemoryStore());
}
