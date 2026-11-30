// Firestore layout (Phase 3, docs/phase-3-contract.md; rooms: docs/rooms-contract.md). The single source of document paths:
// only change it here. The old `users/{uid}/conversations/**` tree is no longer read
// (scripts/delete-old-conversations.mjs removes it).

export interface ProjectRef {
  projectId: string;
}

export const paths = {
  users: () => "users",
  user: (uid: string) => `users/${uid}`,
  workshops: () => "workshops",
  workshop: (workshopId: string) => `workshops/${workshopId}`,
  /** `{ workshopId }`: uniqueness + lookup of join codes (server only). */
  joinCode: (code: string) => `joinCodes/${code}`,
  teams: () => "teams",
  team: (teamId: string) => `teams/${teamId}`,
  /** `{ passwordHash, updatedAt }`: a room password hash (server only, deleted with the room). */
  roomSecret: (teamId: string) => `roomSecrets/${teamId}`,
  /** `{ rooms: RoomSummary[], updatedAt }`: the room list of a workshop, no secrets (server only). */
  roomSummary: (workshopId: string) => `roomSummaries/${workshopId}`,
  /** `{ fails, lockedUntil, updatedAt }`: wrong password / code throttle (server only, src/lib/data/throttle.ts). */
  throttle: (key: string) => `throttles/${key}`,
  projects: () => "projects",
  project: ({ projectId }: ProjectRef) => `projects/${projectId}`,
  messages: (ref: ProjectRef) => `${paths.project(ref)}/messages`,
  message: (ref: ProjectRef, messageId: string) => `${paths.messages(ref)}/${messageId}`,
  events: (ref: ProjectRef) => `${paths.project(ref)}/events`,
  event: (ref: ProjectRef, eventId: string) => `${paths.events(ref)}/${eventId}`,
  briefs: () => "briefs",
  /** The current `Brief` of a project (server only, docs/phase-5-contract.md). */
  brief: ({ projectId }: ProjectRef) => `briefs/${projectId}`,
  /** Every saved version of the brief, never changed or deleted (server only). */
  briefVersions: (ref: ProjectRef) => `${paths.brief(ref)}/versions`,
  briefVersion: (ref: ProjectRef, versionId: string) => `${paths.briefVersions(ref)}/${versionId}`,
};
