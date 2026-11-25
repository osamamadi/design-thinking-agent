// Client-side data access (browser SDK): snapshot listeners for the signed-in user's doc, teams,
// project and messages (reads allowed to team members by firestore.rules), plus the only two
// client writes the rules allow (create own user doc, onboardingCompleted).
// Import only from client components / hooks.
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import type { Message, Project, Team, UserProfile } from "@/lib/types";
import { getClientDb } from "@/lib/firebase/client";
import { toMessage, toProject, toUserProfile } from "./convert";
import { toTeam } from "./convert-team";
import { paths, type ProjectRef } from "./paths";
import { newUserDoc, type UserSeed } from "./users";

type OnError = (error: Error) => void;

/** `null` = the document does not exist (yet). */
export function subscribeUser(
  uid: string,
  onData: (user: UserProfile | null) => void,
  onError: OnError,
): Unsubscribe {
  return onSnapshot(
    doc(getClientDb(), paths.user(uid)),
    (snap) => onData(snap.exists() ? toUserProfile(uid, snap.data()) : null),
    onError,
  );
}

/** Teams the user is a member of (any workshop; the hook picks the active one). */
export function subscribeMyTeams(
  uid: string,
  onData: (teams: Team[]) => void,
  onError: OnError,
): Unsubscribe {
  // array-contains on memberIds matches the rule (uid in resource.data.memberIds); no index needed.
  const q = query(
    collection(getClientDb(), paths.teams()),
    where("memberIds", "array-contains", uid),
  );
  return onSnapshot(q, (snap) => onData(snap.docs.map((d) => toTeam(d.id, d.data()))), onError);
}

export function subscribeProject(
  ref: ProjectRef,
  onData: (project: Project | null) => void,
  onError: OnError,
): Unsubscribe {
  return onSnapshot(
    doc(getClientDb(), paths.project(ref)),
    (snap) => onData(snap.exists() ? toProject(snap.id, snap.data()) : null),
    onError,
  );
}

/** Oldest first (by createdAt). */
export function subscribeMessages(
  ref: ProjectRef,
  onData: (messages: Message[]) => void,
  onError: OnError,
): Unsubscribe {
  const q = query(collection(getClientDb(), paths.messages(ref)), orderBy("createdAt", "asc"));
  return onSnapshot(q, (snap) => onData(snap.docs.map((d) => toMessage(d.id, d.data()))), onError);
}

/** Creates `users/{uid}` on first sign-in (onboardingCompleted=false). No-op if it exists. */
export async function ensureUserDoc(uid: string, seed: UserSeed): Promise<void> {
  const db = getClientDb();
  const ref = doc(db, paths.user(uid));
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists()) return;
    tx.set(ref, { ...newUserDoc(seed, 0), createdAt: serverTimestamp() });
  });
}

export async function setOnboardingCompleted(uid: string): Promise<void> {
  await updateDoc(doc(getClientDb(), paths.user(uid)), { onboardingCompleted: true });
}
