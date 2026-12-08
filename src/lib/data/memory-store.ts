// In-memory DocStore for tests (and a reference for the Firestore adapter's semantics).
import type {
  DocData,
  DocSnapshot,
  DocStore,
  ListOptions,
  SetOptions,
  StoreTransaction,
} from "./store";

function isPlainObject(value: unknown): value is DocData {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

/**
 * Firestore-like deep merge of maps; arrays and scalars are replaced.
 * Like real Firestore, an EMPTY map in a merge is a leaf value and replaces the existing map
 * (it does not "merge nothing"), so callers must omit empty maps they don't mean to overwrite.
 */
export function deepMerge(target: DocData, source: DocData): DocData {
  const out: DocData = { ...target };
  for (const [key, value] of Object.entries(source)) {
    const current = out[key];
    const mergeable =
      isPlainObject(value) && Object.keys(value).length > 0 && isPlainObject(current);
    out[key] = mergeable ? deepMerge(current, value) : value;
  }
  return out;
}

function compare(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a ?? "").localeCompare(String(b ?? ""));
}

function matches(data: DocData, options: ListOptions): boolean {
  return (options.where ?? []).every((clause) => {
    const value = data[clause.field];
    if (clause.op === "==") return value === clause.value;
    if (clause.op === ">=") {
      // Like Firestore: only values of the same type compare.
      return typeof value === typeof clause.value && compare(value, clause.value) >= 0;
    }
    return Array.isArray(value) && value.includes(clause.value);
  });
}

export interface MemoryStore extends DocStore {
  /** Snapshot of every stored document, keyed by path (for assertions). */
  dump(): Record<string, DocData>;
}

export function createMemoryStore(initial: Record<string, DocData> = {}): MemoryStore {
  const docs = new Map<string, DocData>(Object.entries(clone(initial)));

  const write = (path: string, data: DocData, options?: SetOptions) => {
    const existing = docs.get(path);
    docs.set(path, clone(options?.merge && existing ? deepMerge(existing, data) : data));
  };

  const list = (collectionPath: string, options: ListOptions = {}): DocSnapshot[] => {
    const prefix = `${collectionPath}/`;
    const rows: DocSnapshot[] = [];
    for (const [path, data] of docs) {
      const rest = path.slice(prefix.length);
      if (
        path.startsWith(prefix) &&
        rest.length > 0 &&
        !rest.includes("/") &&
        matches(data, options)
      ) {
        rows.push({ id: rest, data: clone(data) });
      }
    }
    const { orderBy } = options;
    if (orderBy) {
      const sign = options.direction === "desc" ? -1 : 1;
      rows.sort((a, b) => sign * compare(a.data[orderBy], b.data[orderBy]));
    }
    return options.limit === undefined ? rows : rows.slice(0, options.limit);
  };

  return {
    async get(path) {
      const doc = docs.get(path);
      return doc ? clone(doc) : null;
    },
    async set(path, data, options) {
      write(path, data, options);
    },
    async create(path, data) {
      if (docs.has(path)) return false;
      write(path, data);
      return true;
    },
    async delete(path) {
      docs.delete(path);
    },
    async list(collectionPath, options) {
      return list(collectionPath, options);
    },
    async transaction<T>(fn: (tx: StoreTransaction) => Promise<T>): Promise<T> {
      /** data null = delete. */
      const pending: [string, DocData | null, SetOptions | undefined][] = [];
      const tx: StoreTransaction = {
        async get(path) {
          if (pending.length > 0) throw new Error("Transaction reads must come before writes");
          const doc = docs.get(path);
          return doc ? clone(doc) : null;
        },
        async list(collectionPath, options) {
          if (pending.length > 0) throw new Error("Transaction reads must come before writes");
          return list(collectionPath, options);
        },
        set(path, data, options) {
          pending.push([path, data, options]);
        },
        delete(path) {
          pending.push([path, null, undefined]);
        },
      };
      const result = await fn(tx);
      for (const [path, data, options] of pending) {
        if (data) write(path, data, options);
        else docs.delete(path);
      }
      return result;
    },
    dump() {
      return Object.fromEntries([...docs].map(([path, data]) => [path, clone(data)]));
    },
  };
}
