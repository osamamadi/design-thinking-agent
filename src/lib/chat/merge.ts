// Merges persisted messages (Firestore snapshot) with local, not-yet-saved chat state (pure).
import { companionMessageId } from "@/lib/ids";
import type { ChatMessage, Message } from "@/lib/types";

/** Local statuses that win over the persisted copy of the same message. */
const LOCAL_WINS = new Set<ChatMessage["status"]>(["failed", "streaming"]);

/**
 * - persisted messages are the base;
 * - a local item with the same id only overrides the status when it is failed/streaming
 *   (e.g. the server saved the student message but the reply failed);
 * - local items not persisted yet are added (optimistic student message, streaming reply);
 * - a local reply is placed right after its student message, whatever the clocks say.
 */
export function mergeMessages(persisted: Message[], local: ChatMessage[]): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  for (const message of persisted) byId.set(message.id, { ...message });
  const added: ChatMessage[] = [];
  for (const item of local) {
    const saved = byId.get(item.id);
    if (saved) {
      if (LOCAL_WINS.has(item.status)) byId.set(item.id, { ...saved, status: item.status });
    } else {
      added.push(item);
    }
  }
  const all = [...byId.values()];
  for (const item of added) {
    if (item.role === "companion") {
      const student = all.find((m) => m.role === "student" && companionMessageId(m.id) === item.id);
      all.push(student ? { ...item, createdAt: student.createdAt } : item);
    } else {
      all.push(item);
    }
  }
  return all
    .map((message, index) => ({ message, index }))
    .sort(
      (a, b) =>
        a.message.createdAt - b.message.createdAt ||
        roleRank(a.message) - roleRank(b.message) ||
        a.index - b.index,
    )
    .map(({ message }) => message);
}

function roleRank(message: ChatMessage): number {
  return message.role === "student" ? 0 : 1;
}
