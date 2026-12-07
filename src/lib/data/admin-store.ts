// DocStore backed by the Firebase Admin SDK (server only; bypasses security rules).
// Never import from client code (pulls Node-only SDKs).
import { Timestamp, type Firestore, type Query } from "firebase-admin/firestore";
import type { DocData, DocSnapshot, DocStore, ListOptions, SetOptions } from "./store";

const ALREADY_EXISTS = 6; // gRPC status code

function isPlainObject(value: unknown): value is DocData {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

/** Epoch ms in "*At" fields -> Timestamp (recursively through plain maps). */
export function toFirestoreData(data: DocData): DocData {
  const out: DocData = {};
  for (const [key, value] of Object.entries(data)) {
    if (key.endsWith("At") && typeof value === "number") out[key] = Timestamp.fromMillis(value);
    else if (isPlainObject(value)) out[key] = toFirestoreData(value);
    else out[key] = value;
  }
  return out;
}

/** Timestamp -> epoch ms (recursively). */
export function fromFirestoreValue(value: unknown): unknown {
  if (value instanceof Timestamp) return value.toMillis();
  if (Array.isArray(value)) return value.map(fromFirestoreValue);
  if (isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fromFirestoreValue(v)]));
  }
  return value;
}

const fromFirestoreData = (data: DocData | undefined): DocData | null =>
  data ? (fromFirestoreValue(data) as DocData) : null;

const setOptions = (options?: SetOptions) => ({ merge: options?.merge === true });

function buildQuery(db: Firestore, collectionPath: string, options: ListOptions = {}): Query {
  let query: Query = db.collection(collectionPath);
  for (const clause of options.where ?? []) {
    // "*At" fields are stored as Timestamps (toFirestoreData): compare with one.
    const value =
      clause.field.endsWith("At") && typeof clause.value === "number"
        ? Timestamp.fromMillis(clause.value)
        : clause.value;
    query = query.where(clause.field, clause.op, value);
  }
  if (options.orderBy) query = query.orderBy(options.orderBy, options.direction ?? "asc");
  if (options.limit !== undefined) query = query.limit(options.limit);
  return query;
}

const toSnapshots = (docs: { id: string; data(): DocData }[]): DocSnapshot[] =>
  docs.map((doc) => ({ id: doc.id, data: fromFirestoreData(doc.data()) ?? {} }));

export function createAdminStore(db: Firestore): DocStore {
  return {
    async get(path) {
      const snap = await db.doc(path).get();
      return fromFirestoreData(snap.data());
    },
    async set(path, data, options) {
      await db.doc(path).set(toFirestoreData(data), setOptions(options));
    },
    async create(path, data) {
      try {
        await db.doc(path).create(toFirestoreData(data));
        return true;
      } catch (error) {
        if ((error as { code?: unknown }).code === ALREADY_EXISTS) return false;
        throw error;
      }
    },
    async delete(path) {
      await db.doc(path).delete();
    },
    async list(collectionPath, options) {
      const snap = await buildQuery(db, collectionPath, options).get();
      return toSnapshots(snap.docs);
    },
    transaction(fn) {
      return db.runTransaction((t) =>
        fn({
          async get(path) {
            const snap = await t.get(db.doc(path));
            return fromFirestoreData(snap.data());
          },
          async list(collectionPath, options) {
            const snap = await t.get(buildQuery(db, collectionPath, options));
            return toSnapshots(snap.docs);
          },
          set(path, data, options) {
            t.set(db.doc(path), toFirestoreData(data), setOptions(options));
          },
          delete(path) {
            t.delete(db.doc(path));
          },
        }),
      );
    },
  };
}
