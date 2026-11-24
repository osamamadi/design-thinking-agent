// Dev mock mode: the same client-side functions as `client.ts`, backed by the dev server's
// in-memory store (through /api/dev-mock) instead of Firestore. Only reachable when
// `isDevMock()` is true (see `client.ts`). "Listeners" poll and emit only when data changed.
import type { Conversation, Message, UserProfile } from "@/lib/types";
import type { ConversationRef } from "./paths";

type OnError = (error: Error) => void;
type Unsubscribe = () => void;

const POLL_MS = 500;
const refreshers = new Set<() => Promise<void>>();

async function read<T>(query: string): Promise<T> {
  const response = await fetch(`/api/dev-mock?${query}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`dev-mock read failed (${response.status})`);
  return (await response.json()) as T;
}

async function act(action: "ensureUser" | "completeOnboarding"): Promise<void> {
  const response = await fetch("/api/dev-mock", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`dev-mock ${action} failed (${response.status})`);
}

/** Re-reads every active listener now (used after writes so the UI does not wait for a poll). */
async function refreshAll(): Promise<void> {
  await Promise.all([...refreshers].map((refresh) => refresh()));
}

function watch<T>(
  load: () => Promise<T>,
  onData: (data: T) => void,
  onError: OnError,
): Unsubscribe {
  let active = true;
  let last: string | undefined;
  let failing = false;
  const refresh = async () => {
    try {
      const data = await load();
      failing = false;
      if (!active) return;
      const serialized = JSON.stringify(data);
      if (serialized === last) return;
      last = serialized;
      onData(data);
    } catch (error) {
      if (!active || failing) return;
      failing = true; // report once per failure streak
      onError(error instanceof Error ? error : new Error(String(error)));
    }
  };
  refreshers.add(refresh);
  void refresh();
  const timer = setInterval(() => void refresh(), POLL_MS);
  return () => {
    active = false;
    clearInterval(timer);
    refreshers.delete(refresh);
  };
}

export function mockSubscribeUser(
  _uid: string,
  onData: (user: UserProfile | null) => void,
  onError: OnError,
): Unsubscribe {
  return watch(() => read<UserProfile | null>("kind=user"), onData, onError);
}

export function mockSubscribeConversations(
  _uid: string,
  onData: (conversations: Conversation[]) => void,
  onError: OnError,
): Unsubscribe {
  return watch(() => read<Conversation[]>("kind=conversations"), onData, onError);
}

export function mockSubscribeConversation(
  ref: ConversationRef,
  onData: (conversation: Conversation | null) => void,
  onError: OnError,
): Unsubscribe {
  const id = encodeURIComponent(ref.conversationId);
  return watch(() => read<Conversation | null>(`kind=conversation&id=${id}`), onData, onError);
}

export function mockSubscribeMessages(
  ref: ConversationRef,
  onData: (messages: Message[]) => void,
  onError: OnError,
): Unsubscribe {
  const id = encodeURIComponent(ref.conversationId);
  return watch(() => read<Message[]>(`kind=messages&id=${id}`), onData, onError);
}

export async function mockEnsureUserDoc(): Promise<void> {
  await act("ensureUser");
  await refreshAll();
}

export async function mockSetOnboardingCompleted(): Promise<void> {
  await act("completeOnboarding");
  await refreshAll();
}

/** Called by the chat transport once the server has saved the student message. */
export function refreshDevMock(): Promise<void> {
  return refreshAll();
}
