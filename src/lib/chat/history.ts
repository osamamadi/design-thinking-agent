// Persisted messages -> model history (pure).
import type { ModelTurn } from "@/lib/gemini/types";
import type { Message } from "@/lib/types";

/**
 * Keeps messages up to and including the current student message, puts that message last,
 * drops empty texts and merges consecutive same-role turns (e.g. an earlier failed send that
 * never got a reply) so the model always sees alternating turns ending with the student.
 */
export function toModelHistory(recent: Message[], current: Message): ModelTurn[] {
  const before = recent.filter((m) => m.id !== current.id && m.createdAt <= current.createdAt);
  const turns: ModelTurn[] = [];
  for (const message of [...before, current]) {
    const text = message.text.trim();
    if (!text) continue;
    const role = message.role === "student" ? "user" : "model";
    const last = turns.at(-1);
    if (last && last.role === role) last.text += `\n\n${text}`;
    else turns.push({ role, text });
  }
  // The model expects the conversation to start with a user turn.
  while (turns[0]?.role === "model") turns.shift();
  return turns;
}
