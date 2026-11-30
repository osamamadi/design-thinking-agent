// Message repository (server writer side). Works against any DocStore.
import type { Message, PersistedMessageStatus } from "@/lib/types";
import { toMessage } from "./convert";
import { paths, type ProjectRef } from "./paths";
import type { DocStore } from "./store";

export const HISTORY_LIMIT = 20;

export interface StudentMessageInput {
  id: string;
  text: string;
  now: number;
  /** The team member who wrote it (shown to the team, used as `[Name]:` in the model history). */
  authorUid: string;
  authorName: string;
  /** The brief version in use when the message is saved; absent = none. */
  briefVersionId?: string | null;
}

export interface CompanionMessageInput {
  id: string;
  text: string;
  status: PersistedMessageStatus;
  now: number;
  /** The brief version its prompt was built with; absent = none. */
  briefVersionId?: string | null;
}

export interface MessageRepository {
  get(ref: ProjectRef, id: string): Promise<Message | null>;
  /**
   * Saves the student message once. Resending the same id is a no-op that returns the
   * originally stored message (`created: false`), so retries never duplicate or rewrite it.
   */
  upsertStudent(
    ref: ProjectRef,
    input: StudentMessageInput,
  ): Promise<{ message: Message; created: boolean }>;
  saveCompanion(ref: ProjectRef, input: CompanionMessageInput): Promise<Message>;
  /** The newest `limit` messages, oldest first (ready to send as model history). */
  listRecent(ref: ProjectRef, limit?: number): Promise<Message[]>;
  /** Every message of the project, oldest first (admin views and exports). */
  listAll(ref: ProjectRef): Promise<Message[]>;
}

export function studentMessageDoc(input: StudentMessageInput) {
  return {
    role: "student",
    text: input.text,
    createdAt: input.now,
    status: "complete",
    authorUid: input.authorUid,
    authorName: input.authorName,
    briefVersionId: input.briefVersionId ?? null,
  };
}

export function companionMessageDoc(input: CompanionMessageInput) {
  return {
    role: "companion",
    text: input.text,
    createdAt: input.now,
    status: input.status,
    briefVersionId: input.briefVersionId ?? null,
  };
}

export function createMessageRepository(store: DocStore): MessageRepository {
  return {
    async get(ref, id) {
      const data = await store.get(paths.message(ref, id));
      return data ? toMessage(id, data) : null;
    },
    async upsertStudent(ref, input) {
      const path = paths.message(ref, input.id);
      const created = await store.create(path, studentMessageDoc(input));
      if (created) return { message: toMessage(input.id, studentMessageDoc(input)), created };
      const existing = await store.get(path);
      if (!existing) throw new Error("Student message vanished after create conflict");
      return { message: toMessage(input.id, existing), created: false };
    },
    async saveCompanion(ref, input) {
      const doc = companionMessageDoc(input);
      await store.set(paths.message(ref, input.id), doc);
      return toMessage(input.id, doc);
    },
    async listRecent(ref, limit = HISTORY_LIMIT) {
      const rows = await store.list(paths.messages(ref), {
        orderBy: "createdAt",
        direction: "desc",
        limit,
      });
      return rows.map((row) => toMessage(row.id, row.data)).reverse();
    },
    async listAll(ref) {
      const rows = await store.list(paths.messages(ref));
      return rows
        .map((row) => toMessage(row.id, row.data))
        .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
    },
  };
}
