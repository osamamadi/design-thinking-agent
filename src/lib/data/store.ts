// Minimal document-store interface the repositories are written against. Implementations:
// Firestore Admin (`admin-store.ts`, server) and in-memory (`memory-store.ts`, tests).
// Convention: timestamps are epoch ms numbers in fields whose name ends in "At"
// (createdAt, updatedAt, unlockedAt). The Firestore adapter stores them as Timestamps.

export type DocData = Record<string, unknown>;

export interface DocSnapshot {
  id: string;
  data: DocData;
}

/**
 * Equality, array membership and ">=" (a range on ONE field, used alone: e.g. the messages since a
 * time, for the admin's incremental poll). All work with Firestore's automatic single-field indexes.
 */
export type WhereOp = "==" | "array-contains" | ">=";

export interface WhereClause {
  field: string;
  op: WhereOp;
  /**
   * A string, number or boolean. A number compared with an "*At" field is epoch ms: the Firestore
   * adapter turns it into a Timestamp like the stored value.
   */
  value: string | number | boolean;
}

export interface ListOptions {
  /** All clauses must match (AND). */
  where?: WhereClause[];
  /**
   * Do NOT combine with `where` on another field (that needs a composite index we do not have):
   * filter with `where`, then sort in memory (classroom scale).
   */
  orderBy?: string;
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
  /** A query read inside the transaction (e.g. "is this user already in a team?"). */
  list(collectionPath: string, options?: ListOptions): Promise<DocSnapshot[]>;
  set(path: string, data: DocData, options?: SetOptions): void;
  /** Deletes one document (never its subcollections: list and delete those explicitly). */
  delete(path: string): void;
}

export interface DocStore {
  get(path: string): Promise<DocData | null>;
  set(path: string, data: DocData, options?: SetOptions): Promise<void>;
  /** Creates the document only if it does not exist. Resolves false when it already existed. */
  create(path: string, data: DocData): Promise<boolean>;
  /** Deletes one document (a missing one is fine). Subcollections are NOT deleted. */
  delete(path: string): Promise<void>;
  list(collectionPath: string, options?: ListOptions): Promise<DocSnapshot[]>;
  transaction<T>(fn: (tx: StoreTransaction) => Promise<T>): Promise<T>;
}
