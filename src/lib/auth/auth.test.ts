import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { newUserDoc } from "@/lib/data/users";
import { parseEmailList, roleForEmail, roleForToken } from "./roles";
import { resolveCaller } from "./session";

const env = { ADMIN_EMAILS: " Boss@Example.com, second@example.com ," };
// The removed STAFF_EMAILS (2026-11-25) must be ignored even if it is still set somewhere.
const legacyEnv = { ...env, STAFF_EMAILS: "ta@example.com" };

describe("roleForEmail / roleForToken", () => {
  it("parses comma lists: trimmed, lower-case, no empty entries", () => {
    expect([...parseEmailList(" A@x.com ,, b@Y.com ")]).toEqual(["a@x.com", "b@y.com"]);
    expect(parseEmailList(undefined).size).toBe(0);
  });

  it("ADMIN_EMAILS only: case-insensitive admins, everyone else is a student", () => {
    expect(roleForEmail("boss@example.com", env)).toBe("admin");
    expect(roleForEmail("  SECOND@example.COM ", env)).toBe("admin");
    expect(roleForEmail("TA@example.com", env)).toBe("student");
    expect(roleForEmail("student@example.com", env)).toBe("student");
    expect(roleForEmail("", env)).toBe("student");
    expect(roleForEmail(null, env)).toBe("student");
    expect(roleForEmail("boss@example.com", {})).toBe("student");
  });

  it("a former staff email is a student (STAFF_EMAILS is not read)", () => {
    expect(roleForEmail("ta@example.com", legacyEnv)).toBe("student");
    expect(roleForToken({ email: "ta@example.com", email_verified: true }, legacyEnv)).toBe(
      "student",
    );
    expect(roleForEmail("boss@example.com", legacyEnv)).toBe("admin");
  });

  it("only a verified email grants a role", () => {
    expect(roleForToken({ email: "boss@example.com", email_verified: true }, env)).toBe("admin");
    expect(roleForToken({ email: "boss@example.com", email_verified: false }, env)).toBe("student");
    expect(roleForToken({ email: "second@example.com" }, env)).toBe("student");
  });
});

describe("resolveCaller", () => {
  afterEach(() => vi.unstubAllEnvs());
  const token = {
    uid: "u1",
    email: "second@example.com",
    email_verified: true,
    name: "Tal Cohen",
    picture: "https://img/p.png",
  };
  const now = () => 42;

  it("creates the user doc (newUserDoc + role) when missing", async () => {
    const store = createMemoryStore();
    const caller = await resolveCaller(token, store, { env, now });
    expect(caller).toEqual({
      uid: "u1",
      role: "admin",
      realRole: "admin",
      name: "Tal Cohen",
      email: "second@example.com",
      photoURL: "https://img/p.png",
    });
    expect(store.dump()[paths.user("u1")]).toEqual({
      ...newUserDoc(
        { displayName: "Tal Cohen", email: "second@example.com", photoURL: "https://img/p.png" },
        42,
      ),
      role: "admin",
    });
  });

  it("writes the role only when it changed and keeps the client's fields", async () => {
    const existing = {
      ...newUserDoc({ displayName: "Tal", email: "second@example.com", photoURL: null }, 1),
    };
    const store = createMemoryStore({
      [paths.user("u1")]: { ...existing, onboardingCompleted: true, role: "student" },
    });
    const writes: string[] = [];
    const spy = {
      ...store,
      async set(path: string, data: Record<string, unknown>, options?: { merge?: boolean }) {
        writes.push(path);
        return store.set(path, data, options);
      },
    };
    expect((await resolveCaller(token, spy, { env, now })).role).toBe("admin");
    expect(store.dump()[paths.user("u1")]).toMatchObject({
      role: "admin",
      onboardingCompleted: true,
    });
    await resolveCaller(token, spy, { env, now });
    expect(writes).toHaveLength(1); // the second call found the same role: no write

    // Removed from ADMIN_EMAILS -> back to student on the next call.
    expect((await resolveCaller(token, spy, { env: {}, now })).role).toBe("student");
    expect(store.dump()[paths.user("u1")]).toMatchObject({ role: "student" });
  });

  it("reads a stale stored 'staff' as student and rewrites it (removed role)", async () => {
    const ta = { uid: "ta", email: "ta@example.com", email_verified: true };
    const store = createMemoryStore({
      [paths.user("ta")]: {
        ...newUserDoc({ displayName: "Ta", email: "ta@example.com", photoURL: null }, 1),
        onboardingCompleted: true,
        role: "staff",
      },
    });
    const caller = await resolveCaller(ta, store, { env: legacyEnv, now });
    expect(caller).toMatchObject({ role: "student", realRole: "student" });
    expect(store.dump()[paths.user("ta")]).toMatchObject({
      role: "student",
      onboardingCompleted: true,
    });
  });

  it("ignores STAFF_EMAILS in the process env", async () => {
    vi.stubEnv("ADMIN_EMAILS", "boss@example.com");
    vi.stubEnv("STAFF_EMAILS", "ta@example.com");
    const store = createMemoryStore();
    const ta = { uid: "ta", email: "ta@example.com", email_verified: true };
    expect(await resolveCaller(ta, store, { now })).toMatchObject({ role: "student" });
    const boss = { uid: "b", email: "boss@example.com", email_verified: true };
    expect(await resolveCaller(boss, store, { now })).toMatchObject({ role: "admin" });
  });

  it("falls back to the email prefix for the name, never the full email", async () => {
    const caller = await resolveCaller(
      { uid: "u2", email: "dana.l@example.com", email_verified: false },
      createMemoryStore(),
      { env, now },
    );
    expect(caller).toMatchObject({ role: "student", name: "dana.l", photoURL: null });
  });
});
