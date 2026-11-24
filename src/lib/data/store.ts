// Minimal document-store interface the repositories are written against. Implementations:
// Firestore Admin (`admin-store.ts`, server) and in-memory (`memory-store.ts`, tests).
// Convention: timestamps are epoch ms numbers in fields whose name ends in "At"
// (createdAt, updatedAt, unlockedAt). The Firestore adapter stores them as Timestamps.

export type DocData = Record<string, unknown>;

export interface DocSnapshot {
  id: string;
  data: DocData;
}

export interface ListOptions {
  orderBy: string;
  direction?: "asc" | "desc";
  limit?: number;
}

export interface SetOptions {
  /** Deep-merge into the existing document instead of replacing it. */
  merge?: boolean;
}

/** All reads must happen before the first write (Firestore transaction rule). */
export interface StoreTransaction {
  get(path: string): Promise<DocData | null>;
  set(path: string, data: DocData, options?: SetOptions): void;
}

export interface DocStore {
  get(path: string): Promise<DocData | null>;
  set(path: string, data: DocData, options?: SetOptions): Promise<void>;
  /** Creates the document only if it does not exist. Resolves false when it already existed. */
  create(path: string, data: DocData): Promise<boolean>;
  list(collectionPath: string, options: ListOptions): Promise<DocSnapshot[]>;
  transaction<T>(fn: (tx: StoreTransaction) => Promise<T>): Promise<T>;
}
