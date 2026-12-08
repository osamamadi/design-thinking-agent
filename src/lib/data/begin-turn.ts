// The start of a chat turn, in ONE transaction on the project and team docs, BEFORE the reply
// stream starts (docs/phase-3-contract.md, "Chat turn" 1-3): membership, idempotent replay,
// a closed workshop, the reply lock and the team's daily limit. Only when every check passes is
// the student message saved (with its `message_sent` / `session_start` events), so a refused
// request leaves nothing. The project also keeps `studentMessageCount` (admin views read it
// instead of every message, docs/must-list-contract.md A4).
import { isDailyLimitReached } from "@/lib/chat/daily-limit";
import { isLockedForOther, newLock, ownsLock } from "@/lib/chat/reply-lock";
import { messageLength } from "@/lib/chat/validate";
import { companionMessageId } from "@/lib/ids";
import type { ChatErrorCode, Message, Project } from "@/lib/types";
import { toMessage, toProject } from "./convert";
import { toTeam } from "./convert-team";
import { eventIds, writeEvent } from "./events";
import { studentMessageDoc } from "./messages";
import { paths, type ProjectRef } from "./paths";
import type { DocData, DocStore, StoreTransaction } from "./store";
import { isWorkshopClosed } from "./workshops";

/** A member's first message after this much silence starts a new session (research event). */
export const SESSION_GAP_MS = 30 * 60_000;

/**
 * Project field: how many student messages the project has (server-written, not in `Project`).
 * Projects saved before it existed have none: the first new message counts them once.
 */
export const STUDENT_MESSAGE_COUNT = "studentMessageCount";

/** The stored student message count, or null for a project from before the field existed. */
export function studentMessageCountOf(projectData: DocData): number | null {
  const value = projectData[STUDENT_MESSAGE_COUNT];
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

export interface BeginTurnInput {
  ref: ProjectRef;
  uid: string;
  authorName: string;
  messageId: string;
  text: string;
  pasted: boolean;
  pastedLength: number;
  now: number;
}

export type BeginTurnRefusal = Extract<
  ChatErrorCode,
  "not_found" | "forbidden" | "reply_in_progress" | "daily_limit" | "workshop_closed"
>;

export type BeginTurnResult =
  /** The message was answered already: replay the saved reply (no lock, nothing counted). */
  | { kind: "replay"; student: Message; reply: Message; project: Project }
  /** The lock is ours; `created` = the student message was saved now (not a resend). */
  | { kind: "start"; student: Message; project: Project; created: boolean }
  | { kind: "refused"; code: BeginTurnRefusal };

export async function beginTurn(store: DocStore, input: BeginTurnInput): Promise<BeginTurnResult> {
  const { ref, uid, now } = input;
  const projectPath = paths.project(ref);
  const studentPath = paths.message(ref, input.messageId);
  const replyId = companionMessageId(input.messageId);

  return store.transaction(async (tx): Promise<BeginTurnResult> => {
    const projectData = await tx.get(projectPath);
    if (!projectData) return { kind: "refused", code: "not_found" };
    const project = toProject(ref.projectId, projectData);
    if (!project.memberIds.includes(uid)) return { kind: "refused", code: "forbidden" };

    // The workshop doc is read too (one extra read per turn, in parallel): teams written before
    // the `workshopClosed` copy existed are still refused once the workshop is closed.
    const [teamData, workshopData, studentData, replyData] = await Promise.all([
      project.teamId ? tx.get(paths.team(project.teamId)) : Promise.resolve(null),
      project.workshopId ? tx.get(paths.workshop(project.workshopId)) : Promise.resolve(null),
      tx.get(studentPath),
      tx.get(paths.message(ref, replyId)),
    ]);
    if (studentData && replyData) {
      return {
        kind: "replay",
        student: toMessage(input.messageId, studentData),
        reply: toMessage(replyId, replyData),
        project,
      };
    }
    const team = teamData ? toTeam(project.teamId, teamData) : null;
    // A closed workshop stops chat (the students are on the end screen). An answered message is
    // still replayed above, so a resend never loses a reply the student already got.
    if (isWorkshopClosed(teamData, workshopData)) {
      return { kind: "refused", code: "workshop_closed" };
    }
    if (isLockedForOther(project.replyInProgress, input.messageId, now)) {
      return { kind: "refused", code: "reply_in_progress" };
    }
    if (team && isDailyLimitReached(team.dailyReplies, now)) {
      return { kind: "refused", code: "daily_limit" };
    }

    const projectUpdate: DocData = { replyInProgress: newLock(input.messageId, uid, now) };
    let student: Message;
    if (studentData) {
      student = toMessage(input.messageId, studentData);
    } else {
      // Still before the first write: an old project counts its student messages once.
      const studentsBefore =
        studentMessageCountOf(projectData) ?? (await countStudentMessages(tx, ref));
      const doc = studentMessageDoc({
        id: input.messageId,
        text: input.text,
        now,
        authorUid: uid,
        authorName: input.authorName,
        // The brief pointer at the moment the message is saved (same snapshot as the prompt).
        briefVersionId: project.brief?.versionId ?? null,
      });
      tx.set(studentPath, doc);
      student = toMessage(input.messageId, doc);
      writeMessageEvents(tx, project, input);
      // Decided here, where session_start is decided: every saved message is activity, even one
      // whose reply later fails.
      projectUpdate.memberActivity = { [uid]: now };
      projectUpdate[STUDENT_MESSAGE_COUNT] = studentsBefore + 1;
    }
    tx.set(projectPath, projectUpdate, { merge: true });
    return { kind: "start", student, project, created: !studentData };
  });
}

/** Every student message of the project (only for a project saved before the count existed). */
async function countStudentMessages(tx: StoreTransaction, ref: ProjectRef): Promise<number> {
  const rows = await tx.list(paths.messages(ref), {
    where: [{ field: "role", op: "==", value: "student" }],
  });
  return rows.length;
}

function writeMessageEvents(tx: StoreTransaction, project: Project, input: BeginTurnInput): void {
  const { ref, uid, now } = input;
  const length = messageLength(input.text);
  writeEvent(tx, ref, eventIds.messageSent(input.messageId), {
    type: "message_sent",
    at: now,
    authorUid: uid,
    data: {
      stage: project.stage,
      length,
      pasted: input.pasted,
      pastedLength: input.pasted ? Math.min(length, Math.max(0, input.pastedLength)) : 0,
      briefVersionId: project.brief?.versionId ?? "",
    },
  });
  const last = project.memberActivity[uid];
  if (last === undefined || now - last >= SESSION_GAP_MS) {
    writeEvent(tx, ref, eventIds.sessionStart(input.messageId), {
      type: "session_start",
      at: now,
      authorUid: uid,
      data: { stage: project.stage },
    });
  }
}

/** Clears the lock if it still belongs to `messageId` (a newer turn's lock is left alone). */
export async function releaseReplyLock(
  store: DocStore,
  ref: ProjectRef,
  messageId: string,
): Promise<boolean> {
  const path = paths.project(ref);
  return store.transaction(async (tx) => {
    const data = await tx.get(path);
    if (!data || !ownsLock(toProject(ref.projectId, data).replyInProgress, messageId)) return false;
    tx.set(path, { replyInProgress: null }, { merge: true });
    return true;
  });
}
