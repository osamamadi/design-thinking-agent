// Finishing a chat turn atomically: save the companion reply, then update user stats, badges,
// project xp / messageCount / updatedAt, the stage counters and the effects of the turn's
// tool calls (checked against the students' own words), the team's daily reply count, the
// research events of the turn, and clearing the reply lock. Idempotent per student message
// (`counted` flag), so a resend of an already answered message never double-counts.
import { applyToolCalls, type AppliedTools } from "@/lib/agent/apply";
import { nextDailyReplies } from "@/lib/chat/daily-limit";
import { ownsLock } from "@/lib/chat/reply-lock";
import type { ModelUsage, ToolCallChunk } from "@/lib/gemini/types";
import type { StudentText } from "@/lib/stage/text-match";
import type { Artifacts, BadgeId, PersistedMessageStatus, Project } from "@/lib/types";
import { countComponents } from "@/lib/wireframe/outline";
import {
  newlyUnlockedArtifactBadges,
  newlyUnlockedBadges,
  nextConversationXp,
} from "@/lib/gamification";
import { companionMessageId } from "@/lib/ids";
import { toProject, toUserProfile } from "./convert";
import { toBrief } from "./convert-brief";
import { toTeam } from "./convert-team";
import { eventIds, writeEvent } from "./events";
import { companionMessageDoc } from "./messages";
import { paths, type ProjectRef } from "./paths";
import type { DocData, DocStore, StoreTransaction } from "./store";
import { newUserDoc, type UserSeed } from "./users";

const ARTIFACT_KEYS = [
  "persona",
  "problem",
  "values",
  "ideas",
  "ratings",
  "chosenIdea",
  "prototypePlan",
  "wireframes",
  "simulations",
  "testQuestions",
  "testFeedback",
  "changeDecisions",
] as const satisfies readonly (keyof Artifacts)[];

/** Calls that may name a stakeholder from the brief (the brief is read only for them). */
const needsBrief = (call: Pick<ToolCallChunk, "name" | "args">) =>
  call.name === "simulate_stakeholder" ||
  (call.name === "update_artifact" && call.args.type === "test_feedback");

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
  /** The same messages with their authors (team ideas get the author's first name). */
  recentStudentMessages?: readonly StudentText[];
  /** The brief version the reply's prompt was built with (null = none). */
  briefVersionId?: string | null;
  /** The prompt told the companion to ask the brief origin question (src/lib/brief/origin.ts). */
  originQuestionDue?: boolean;
  /**
   * The reply when `companionText` is empty (the model only called tools), chosen from what the
   * tools actually did in this transaction (src/lib/chat/fallback-reply.ts).
   */
  fallbackText?: (tools: AppliedTools | undefined) => string;
  /** Token counts of this turn's model calls, saved as `model_usage` events (counts only). */
  usage?: readonly { call: number; usage: ModelUsage }[];
}

export interface CompleteTurnResult {
  companionMessageId: string;
  /** The saved reply text (the fallback question when the model wrote none). */
  companionText: string;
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
      return {
        companionMessageId: replyId,
        companionText: input.companionText,
        xp: project.xp,
        unlockedBadges: [],
        counted: false,
      };
    }

    const user = toUserProfile(input.uid, userData ?? {});
    const studentMessages = user.stats.studentMessages + 1;
    const xp = nextConversationXp(project.xp, input.studentText);

    const calls = input.status === "complete" ? (input.toolCalls ?? []) : [];
    // The exact brief version of this turn's prompt (read before any write of the transaction).
    const briefData =
      input.briefVersionId && calls.some(needsBrief)
        ? await tx.get(paths.briefVersion(ref, input.briefVersionId))
        : null;
    const brief = toBrief(briefData);
    // A turn the model flagged as a shortcut request ("write me a persona") answers nothing.
    const shortcut = calls.some((call) => call.name === "flag_shortcut_request");
    const questionsAnsweredInStage =
      project.questionsAnsweredInStage + (input.questionAnswered && !shortcut ? 1 : 0);
    const messagesInStage = project.messagesInStage + 2;
    const tools =
      calls.length > 0
        ? applyToolCalls({ ...project, questionsAnsweredInStage, messagesInStage }, calls, now, {
            recentStudentTexts: input.recentStudentTexts ?? [input.studentText],
            recentStudentMessages: input.recentStudentMessages,
            briefStakeholders: brief ? `${brief.customer}\n${brief.stakeholders}` : "",
          })
        : undefined;
    const effects = tools?.effects ?? {};
    const companionText =
      input.companionText.trim() || !input.fallbackText
        ? input.companionText
        : input.fallbackText(tools);
    // Artifact badges: every member unlocks them on their next turn once the team's work is there.
    const artifacts: Artifacts = { ...project.artifacts, ...savedArtifacts(effects) };
    const unlockedBadges = [
      ...newlyUnlockedBadges(studentMessages, user.badges),
      ...newlyUnlockedArtifactBadges(
        { artifacts, evidence: effects.evidence ?? project.evidence },
        user.badges,
      ),
    ];

    tx.set(
      paths.message(ref, replyId),
      companionMessageDoc({
        id: replyId,
        text: companionText,
        status: input.status,
        now,
        briefVersionId: input.briefVersionId ?? null,
      }),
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

    const projectUpdate: DocData = {
      ...releaseLock,
      xp,
      messageCount: project.messageCount + 2,
      updatedAt: now,
      questionsAnsweredInStage,
      messagesInStage,
    };
    // Write only non-empty maps (a merge with {} would replace the saved artifacts).
    const changed = savedArtifacts(effects);
    if (Object.keys(changed).length > 0) projectUpdate.artifacts = changed;
    if (effects.evidence) projectUpdate.evidence = effects.evidence;
    if (effects.pendingTransition) projectUpdate.pendingTransition = effects.pendingTransition;
    if (effects.shortcutRequests !== undefined) {
      projectUpdate.shortcutRequests = effects.shortcutRequests;
    }
    // The origin question is asked once: only a complete reply whose prompt asked for it counts.
    const originAsked =
      input.originQuestionDue === true &&
      input.status === "complete" &&
      project.briefOriginAskedAt === null;
    if (originAsked) projectUpdate.briefOriginAskedAt = now;
    tx.set(projectPath, projectUpdate, { merge: true });
    if (originAsked) {
      writeEvent(tx, ref, eventIds.briefOriginAsked(replyId), {
        type: "brief_origin_asked",
        at: now,
        authorUid: null,
        data: { briefVersionId: input.briefVersionId ?? "", stage: project.stage },
      });
    }

    // Only a complete reply uses the team's daily allowance (once per student message).
    if (teamPath && teamData && input.status === "complete") {
      const daily = toTeam(project.teamId, teamData).dailyReplies;
      tx.set(teamPath, { dailyReplies: nextDailyReplies(daily, now) }, { merge: true });
    }
    if (tools) writeToolEvents(tx, input, project, tools);
    for (const { call, usage } of input.usage ?? []) {
      // Counts only (never text); not in the CSV export allow-list (src/lib/admin/export.ts).
      writeEvent(tx, ref, modelUsageEventId(replyId, call), {
        type: "model_usage",
        at: now,
        authorUid: null,
        data: {
          stage: project.stage,
          call,
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
          thoughtsTokens: usage.thoughtsTokens,
          cachedTokens: usage.cachedTokens,
        },
      });
    }

    return { companionMessageId: replyId, companionText, xp, unlockedBadges, counted: true, tools };
  });
}

/** One `model_usage` event per model call of a reply (1-based call index). */
export const modelUsageEventId = (replyMessageId: string, call: number) =>
  `model_usage-${replyMessageId}-${call}`;

/** Research events caused by the turn's applied tool calls (deterministic ids: no duplicates). */
function writeToolEvents(
  tx: StoreTransaction,
  input: CompleteTurnInput,
  project: Pick<Project, "stage" | "artifacts">,
  tools: AppliedTools,
): void {
  const { ref, now, uid } = input;
  const { stage } = project;
  const replyId = companionMessageId(input.studentMessageId);
  const { effects } = tools;
  const isNew = <T extends { id: string }>(items: T[] | undefined, before: T[] | undefined) => {
    const known = new Set((before ?? []).map((i) => i.id));
    return (items ?? []).filter((i) => !known.has(i.id));
  };
  for (const w of isNew(effects.wireframes?.items, project.artifacts.wireframes?.items)) {
    writeEvent(tx, ref, eventIds.wireframeVersion(w.id), {
      type: "wireframe_version",
      at: now,
      authorUid: null,
      data: { author: w.author, number: w.number, components: countComponents(w.spec), stage },
    });
  }
  for (const f of isNew(effects.testFeedback?.items, project.artifacts.testFeedback?.items)) {
    if (f.warning !== "vague") continue;
    writeEvent(tx, ref, eventIds.textWarning(f.id), {
      type: "text_warning",
      at: now,
      authorUid: uid,
      data: { kind: "vague_feedback", stage },
    });
  }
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
  const saved = savedArtifacts(effects);
  for (const type of ARTIFACT_KEYS) {
    const artifact = saved[type];
    if (!artifact) continue;
    writeEvent(tx, ref, eventIds.artifactSaved(replyId, type), {
      type: "artifact_saved",
      at: now,
      authorUid: uid,
      data: { type, version: artifact.version },
    });
  }
}

/** The artifacts a turn saved (only the artifact keys of the effects). */
function savedArtifacts(effects: AppliedTools["effects"]): Artifacts {
  const out: Artifacts = {};
  for (const key of ARTIFACT_KEYS) {
    if (effects[key]) Object.assign(out, { [key]: effects[key] });
  }
  return out;
}
