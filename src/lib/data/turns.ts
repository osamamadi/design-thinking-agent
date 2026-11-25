// Finishing a chat turn atomically: save the companion reply, then update user stats, badges,
// project xp / messageCount / updatedAt, the stage counters and the effects of the turn's
// tool calls (checked against the students' own words), the team's daily reply count, the
// research events of the turn, and clearing the reply lock. Idempotent per student message
// (`counted` flag), so a resend of an already answered message never double-counts.
import { applyToolCalls, type AppliedTools } from "@/lib/agent/apply";
import { nextDailyReplies } from "@/lib/chat/daily-limit";
import { ownsLock } from "@/lib/chat/reply-lock";
import type { ToolCallChunk } from "@/lib/gemini/types";
import type { BadgeId, PersistedMessageStatus, StageId } from "@/lib/types";
import { newlyUnlockedBadges, nextConversationXp } from "@/lib/gamification";
import { companionMessageId } from "@/lib/ids";
import { toProject, toUserProfile } from "./convert";
import { toTeam } from "./convert-team";
import { eventIds, writeEvent } from "./events";
import { companionMessageDoc } from "./messages";
import { paths, type ProjectRef } from "./paths";
import type { DocData, DocStore, StoreTransaction } from "./store";
import { newUserDoc, type UserSeed } from "./users";

export interface CompleteTurnInput {
  ref: ProjectRef;
  /** The student whose message this turn answers (their stats and badges are updated). */
  uid: string;
  studentMessageId: string;
  studentText: string;
  companionText: string;
  status: PersistedMessageStatus;
  /** Used only if the user doc does not exist yet (server got the turn before the client). */
  userSeed: UserSeed;
  now: number;
  /** The student message answered a companion question (src/lib/stage isQuestionAnswered). */
  questionAnswered?: boolean;
  /** Model tool calls of this turn; applied only when `status` is `complete`. */
  toolCalls?: Pick<ToolCallChunk, "name" | "args">[];
  /** Student messages, oldest first, the current one last: what the tool guards check. */
  recentStudentTexts?: readonly string[];
}

export interface CompleteTurnResult {
  companionMessageId: string;
  xp: number;
  unlockedBadges: BadgeId[];
  /** False when this student message had already been counted. */
  counted: boolean;
  /** What happened to the tool calls (for server logs); absent when none were applied. */
  tools?: AppliedTools;
}

export async function completeTurn(
  store: DocStore,
  input: CompleteTurnInput,
): Promise<CompleteTurnResult> {
  const { ref, now } = input;
  const replyId = companionMessageId(input.studentMessageId);
  const userPath = paths.user(input.uid);
  const projectPath = paths.project(ref);
  const studentPath = paths.message(ref, input.studentMessageId);

  return store.transaction(async (tx) => {
    const [userData, projectData, studentData] = await Promise.all([
      tx.get(userPath),
      tx.get(projectPath),
      tx.get(studentPath),
    ]);
    // The project is created with its team; a turn never creates one.
    if (!projectData) throw new Error("completeTurn: the project does not exist");
    const project = toProject(ref.projectId, projectData);
    const teamPath = project.teamId ? paths.team(project.teamId) : null;
    const teamData = teamPath ? await tx.get(teamPath) : null;
    const releaseLock: DocData = ownsLock(project.replyInProgress, input.studentMessageId)
      ? { replyInProgress: null }
      : {};

    if (studentData?.counted === true) {
      if (Object.keys(releaseLock).length > 0) tx.set(projectPath, releaseLock, { merge: true });
      return { companionMessageId: replyId, xp: project.xp, unlockedBadges: [], counted: false };
    }

    const user = toUserProfile(input.uid, userData ?? {});
    const studentMessages = user.stats.studentMessages + 1;
    const unlockedBadges = newlyUnlockedBadges(studentMessages, user.badges);
    const xp = nextConversationXp(project.xp, input.studentText);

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

    const calls = input.status === "complete" ? (input.toolCalls ?? []) : [];
    // A turn the model flagged as a shortcut request ("write me a persona") answers nothing.
    const shortcut = calls.some((call) => call.name === "flag_shortcut_request");
    const questionsAnsweredInStage =
      project.questionsAnsweredInStage + (input.questionAnswered && !shortcut ? 1 : 0);
    const messagesInStage = project.messagesInStage + 2;
    const tools =
      calls.length > 0
        ? applyToolCalls({ ...project, questionsAnsweredInStage, messagesInStage }, calls, now, {
            recentStudentTexts: input.recentStudentTexts ?? [input.studentText],
          })
        : undefined;

    const projectUpdate: DocData = {
      ...releaseLock,
      xp,
      messageCount: project.messageCount + 2,
      updatedAt: now,
      questionsAnsweredInStage,
      messagesInStage,
    };
    // Write only non-empty maps (a merge with {} would replace the saved artifacts).
    const effects = tools?.effects ?? {};
    if (effects.persona) projectUpdate.artifacts = { persona: effects.persona };
    if (effects.evidence) projectUpdate.evidence = effects.evidence;
    if (effects.pendingTransition) projectUpdate.pendingTransition = effects.pendingTransition;
    if (effects.shortcutRequests !== undefined) {
      projectUpdate.shortcutRequests = effects.shortcutRequests;
    }
    tx.set(projectPath, projectUpdate, { merge: true });

    // Only a complete reply uses the team's daily allowance (once per student message).
    if (teamPath && teamData && input.status === "complete") {
      const daily = toTeam(project.teamId, teamData).dailyReplies;
      tx.set(teamPath, { dailyReplies: nextDailyReplies(daily, now) }, { merge: true });
    }
    if (tools) writeToolEvents(tx, input, project.stage, tools);

    return { companionMessageId: replyId, xp, unlockedBadges, counted: true, tools };
  });
}

/** Research events caused by the turn's applied tool calls (deterministic ids: no duplicates). */
function writeToolEvents(
  tx: StoreTransaction,
  input: CompleteTurnInput,
  stage: StageId,
  tools: AppliedTools,
): void {
  const { ref, now, uid } = input;
  const replyId = companionMessageId(input.studentMessageId);
  const { effects } = tools;
  if (effects.pendingTransition) {
    writeEvent(tx, ref, eventIds.transitionSuggested(replyId), {
      type: "transition_suggested",
      at: now,
      authorUid: null,
      data: { to: effects.pendingTransition.to },
    });
  }
  const shortcut = tools.applied.find((call) => call.name === "flag_shortcut_request");
  if (effects.shortcutRequests !== undefined) {
    writeEvent(tx, ref, eventIds.shortcutRequest(input.studentMessageId), {
      type: "shortcut_request",
      at: now,
      authorUid: uid,
      data: { kind: shortcut?.name === "flag_shortcut_request" ? shortcut.kind : "unknown", stage },
    });
  }
  if (effects.persona) {
    writeEvent(tx, ref, eventIds.artifactSaved(replyId), {
      type: "artifact_saved",
      at: now,
      authorUid: uid,
      data: { type: "persona", version: effects.persona.version },
    });
  }
}
