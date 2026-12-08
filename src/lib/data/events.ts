// Research events: projects/{projectId}/events/{eventId} (docs/phase-3-contract.md, Step 6).
// Written by the server only, in the same transaction as the change they record. Events that
// happen once per message have deterministic ids, so a retried transaction or a resend never
// duplicates them; the others get a fresh id.
import { newId } from "@/lib/ids";
import type { Artifacts, EventType, EventValue, ProjectEvent } from "@/lib/types";

type ArtifactKey = keyof Artifacts;
import { toProjectEvent } from "./convert";
import { paths, type ProjectRef } from "./paths";
import type { DocStore, StoreTransaction } from "./store";

export interface EventInput {
  type: EventType;
  at: number;
  authorUid: string | null;
  data: Record<string, EventValue>;
}

/** Ids of the events that belong to exactly one message (`id` column of the contract table). */
export const eventIds = {
  messageSent: (studentMessageId: string) => `message_sent-${studentMessageId}`,
  sessionStart: (studentMessageId: string) => `session_start-${studentMessageId}`,
  shortcutRequest: (studentMessageId: string) => `shortcut_request-${studentMessageId}`,
  transitionSuggested: (replyMessageId: string) => `transition_suggested-${replyMessageId}`,
  /** One per artifact type per reply; the persona keeps its Phase 3 id. */
  artifactSaved: (replyMessageId: string, type: ArtifactKey = "persona") =>
    type === "persona"
      ? `artifact_saved-${replyMessageId}`
      : `artifact_saved-${type}-${replyMessageId}`,
  /** Once per project, written with the reply that was told to ask it. */
  briefOriginAsked: (replyMessageId: string) => `brief_origin_asked-${replyMessageId}`,
  /** One per wireframe version (companion or team); wireframe ids are unique per project. */
  wireframeVersion: (wireframeId: string) => `wireframe_version-${wireframeId}`,
  /** One per flagged feedback item (feedback ids are unique per project). */
  textWarning: (itemId: string) => `text_warning-${itemId}`,
  /** stage_transition / transition_declined / brief_saved: one per action, no natural key. */
  auto: () => newId(),
};

/** `at` is stored as epoch ms (the field name does not end in "At"). */
export function eventDoc(input: EventInput) {
  return { type: input.type, at: input.at, authorUid: input.authorUid, data: { ...input.data } };
}

/** Queues the event write in `tx` (call after all reads). Same id = overwritten, not duplicated. */
export function writeEvent(
  tx: StoreTransaction,
  ref: ProjectRef,
  eventId: string,
  input: EventInput,
): void {
  tx.set(paths.event(ref, eventId), eventDoc(input));
}

export interface EventRepository {
  /** Every event of the project, oldest first (sorted in memory: no index needed). */
  list(ref: ProjectRef): Promise<ProjectEvent[]>;
}

export function createEventRepository(store: DocStore): EventRepository {
  return {
    async list(ref) {
      const rows = await store.list(paths.events(ref));
      return rows
        .flatMap((row) => {
          const event = toProjectEvent(row.id, row.data);
          return event ? [event] : [];
        })
        .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
    },
  };
}
