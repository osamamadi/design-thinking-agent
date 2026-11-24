// Finishing a chat turn atomically: save the companion reply, then update user stats, badges,
// conversation xp / messageCount / updatedAt. Idempotent per student message (`counted` flag),
// so a resend of an already answered message never double-counts.
import type { BadgeId, PersistedMessageStatus } from "@/lib/types";
import { newlyUnlockedBadges, nextConversationXp } from "@/lib/gamification";
import { companionMessageId } from "@/lib/ids";
import { toConversation, toUserProfile } from "./convert";
import { companionMessageDoc } from "./messages";
import { newConversationDoc } from "./conversations";
import { paths, type ConversationRef } from "./paths";
import type { DocData, DocStore } from "./store";
import { newUserDoc, type UserSeed } from "./users";

export interface CompleteTurnInput {
  ref: ConversationRef;
  studentMessageId: string;
  studentText: string;
  companionText: string;
  status: PersistedMessageStatus;
  /** Used only if the user doc does not exist yet (server got the turn before the client). */
  userSeed: UserSeed;
  now: number;
}

export interface CompleteTurnResult {
  companionMessageId: string;
  xp: number;
  unlockedBadges: BadgeId[];
  /** False when this student message had already been counted. */
  counted: boolean;
}

export async function completeTurn(
  store: DocStore,
  input: CompleteTurnInput,
): Promise<CompleteTurnResult> {
  const { ref, now } = input;
  const replyId = companionMessageId(input.studentMessageId);
  const userPath = paths.user(ref.uid);
  const convPath = paths.conversation(ref);
  const studentPath = paths.message(ref, input.studentMessageId);

  return store.transaction(async (tx) => {
    const [userData, convData, studentData] = await Promise.all([
      tx.get(userPath),
      tx.get(convPath),
      tx.get(studentPath),
    ]);
    const conv = toConversation(ref.conversationId, convData ?? {});

    if (studentData?.counted === true) {
      return { companionMessageId: replyId, xp: conv.xp, unlockedBadges: [], counted: false };
    }

    const user = toUserProfile(ref.uid, userData ?? {});
    const studentMessages = user.stats.studentMessages + 1;
    const unlockedBadges = newlyUnlockedBadges(studentMessages, user.badges);
    const xp = nextConversationXp(conv.xp, input.studentText);

    tx.set(
      paths.message(ref, replyId),
      companionMessageDoc({ id: replyId, text: input.companionText, status: input.status, now }),
    );
    tx.set(studentPath, { counted: true }, { merge: true });

    // Merge only what changed, so a concurrent client write (onboardingCompleted) is untouched.
    const userBase: DocData = userData ? {} : newUserDoc(input.userSeed, now);
    const userUpdate: DocData = { ...userBase, stats: { studentMessages } };
    if (unlockedBadges.length > 0) {
      // Never write an empty `badges` map: in Firestore a merge with {} REPLACES the saved map.
      const badges: DocData = {};
      for (const id of unlockedBadges) badges[id] = { unlockedAt: now };
      userUpdate.badges = badges;
    }
    tx.set(userPath, userUpdate, { merge: true });

    const convBase: DocData = convData ? {} : newConversationDoc(input.studentText, now);
    tx.set(
      convPath,
      { ...convBase, xp, messageCount: conv.messageCount + 2, updatedAt: now },
      { merge: true },
    );

    return { companionMessageId: replyId, xp, unlockedBadges, counted: true };
  });
}
