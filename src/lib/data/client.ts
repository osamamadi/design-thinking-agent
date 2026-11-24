// Client-side data access (browser SDK): snapshot listeners for the signed-in user's tree,
// plus the only two client writes the rules allow (create own user doc, onboardingCompleted).
// Import only from client components / hooks.
// With DEV_MOCK=1 (dev only, see src/lib/dev-mock/enabled.ts) every function here is served by
// ./mock-client.ts instead of Firestore; callers do not change.
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import type { Conversation, Message, UserProfile } from "@/lib/types";
import { isDevMock } from "@/lib/dev-mock/enabled";
import { getClientDb } from "@/lib/firebase/client";
import { toConversation, toMessage, toUserProfile } from "./convert";
import {
  mockEnsureUserDoc,
  mockSetOnboardingCompleted,
  mockSubscribeConversation,
  mockSubscribeConversations,
  mockSubscribeMessages,
  mockSubscribeUser,
} from "./mock-client";
import { paths, type ConversationRef } from "./paths";
import { newUserDoc, type UserSeed } from "./users";

type OnError = (error: Error) => void;

/** `null` = the document does not exist (yet). */
export function subscribeUser(
  uid: string,
  onData: (user: UserProfile | null) => void,
  onError: OnError,
): Unsubscribe {
  if (isDevMock()) return mockSubscribeUser(uid, onData, onError);
  return onSnapshot(
    doc(getClientDb(), paths.user(uid)),
    (snap) => onData(snap.exists() ? toUserProfile(uid, snap.data()) : null),
    onError,
  );
}

/** Newest first (by updatedAt). */
export function subscribeConversations(
  uid: string,
  onData: (conversations: Conversation[]) => void,
  onError: OnError,
): Unsubscribe {
  if (isDevMock()) return mockSubscribeConversations(uid, onData, onError);
  const q = query(
    collection(getClientDb(), paths.conversations(uid)),
    orderBy("updatedAt", "desc"),
  );
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => toConversation(d.id, d.data()))),
    onError,
  );
}

export function subscribeConversation(
  ref: ConversationRef,
  onData: (conversation: Conversation | null) => void,
  onError: OnError,
): Unsubscribe {
  if (isDevMock()) return mockSubscribeConversation(ref, onData, onError);
  return onSnapshot(
    doc(getClientDb(), paths.conversation(ref)),
    (snap) => onData(snap.exists() ? toConversation(snap.id, snap.data()) : null),
    onError,
  );
}

/** Oldest first (by createdAt). */
export function subscribeMessages(
  ref: ConversationRef,
  onData: (messages: Message[]) => void,
  onError: OnError,
): Unsubscribe {
  if (isDevMock()) return mockSubscribeMessages(ref, onData, onError);
  const q = query(collection(getClientDb(), paths.messages(ref)), orderBy("createdAt", "asc"));
  return onSnapshot(q, (snap) => onData(snap.docs.map((d) => toMessage(d.id, d.data()))), onError);
}

/** Creates `users/{uid}` on first sign-in (onboardingCompleted=false). No-op if it exists. */
export async function ensureUserDoc(uid: string, seed: UserSeed): Promise<void> {
  if (isDevMock()) return mockEnsureUserDoc();
  const db = getClientDb();
  const ref = doc(db, paths.user(uid));
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists()) return;
    tx.set(ref, { ...newUserDoc(seed, 0), createdAt: serverTimestamp() });
  });
}

export async function setOnboardingCompleted(uid: string): Promise<void> {
  if (isDevMock()) return mockSetOnboardingCompleted();
  await updateDoc(doc(getClientDb(), paths.user(uid)), { onboardingCompleted: true });
}
