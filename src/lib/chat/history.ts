// Persisted messages -> model history (pure).
import type { ModelTurn } from "@/lib/gemini/types";
import type { Message } from "@/lib/types";

/** Used when a student message has no author name (Phase 2 messages, empty profile name). */
export const FALLBACK_AUTHOR = "Student";

/** First word of the author's name, without brackets (so the `[Name]:` label stays intact). */
export function authorLabel(authorName: string | undefined): string {
  const first = (authorName ?? "").replace(/[[\]]/g, " ").trim().split(/\s+/)[0];
  return first || FALLBACK_AUTHOR;
}

/** `[Dana]: text`: the companion can tell team members apart. */
export function labelStudentText(message: Pick<Message, "authorName">, text: string): string {
  return `[${authorLabel(message.authorName)}]: ${text}`;
}

/**
 * Keeps messages up to and including the current student message, puts that message last,
 * drops empty texts and merges consecutive same-role turns (e.g. an earlier failed send that
 * never got a reply) so the model always sees alternating turns ending with the student.
 * Student texts carry their author's first name (`[Dana]: ...`); companion text is unchanged.
 */
export function toModelHistory(recent: Message[], current: Message): ModelTurn[] {
  const before = recent.filter((m) => m.id !== current.id && m.createdAt <= current.createdAt);
  const turns: ModelTurn[] = [];
  for (const message of [...before, current]) {
    const raw = message.text.trim();
    if (!raw) continue;
    const role = message.role === "student" ? "user" : "model";
    const text = role === "user" ? labelStudentText(message, raw) : raw;
    const last = turns.at(-1);
    if (last && last.role === role) last.text += `\n\n${text}`;
    else turns.push({ role, text });
  }
  // The model expects the conversation to start with a user turn.
  while (turns[0]?.role === "model") turns.shift();
  return turns;
}
