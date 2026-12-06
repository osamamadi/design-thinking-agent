// Raw document data -> Workshop / Team (same tolerant rules as convert.ts).
import type { Team, TeamMember, Workshop } from "@/lib/types";
import { isRecord, num, str, strings, toMillis } from "./convert";
import type { DocData } from "./store";

export function toWorkshop(id: string, data: DocData): Workshop {
  return {
    id,
    name: str(data.name),
    joinCode: str(data.joinCode),
    status: data.status === "closed" ? "closed" : "open",
    createdBy: str(data.createdBy),
    createdAt: toMillis(data.createdAt),
  };
}

function toMembers(value: unknown): TeamMember[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((m): TeamMember[] =>
    isRecord(m) && typeof m.uid === "string"
      ? [
          {
            uid: m.uid,
            name: str(m.name),
            photoURL: typeof m.photoURL === "string" && m.photoURL ? m.photoURL : null,
          },
        ]
      : [],
  );
}

function toDailyReplies(value: unknown): Team["dailyReplies"] {
  if (!isRecord(value)) return { day: "", count: 0 };
  return { day: str(value.day), count: num(value.count) };
}

export function toTeam(id: string, data: DocData): Team {
  return {
    id,
    workshopId: str(data.workshopId),
    name: str(data.name),
    passwordSet: data.passwordSet === true,
    memberIds: strings(data.memberIds),
    members: toMembers(data.members),
    projectId: str(data.projectId),
    dailyReplies: toDailyReplies(data.dailyReplies),
    // Mirrors the workshop status (written on every team when the admin closes / reopens it).
    workshopClosed: data.workshopClosed === true,
    createdBy: str(data.createdBy),
    createdAt: toMillis(data.createdAt),
  };
}
