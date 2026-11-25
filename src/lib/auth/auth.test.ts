import { describe, expect, it } from "vitest";
import { createMemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { newUserDoc } from "@/lib/data/users";
import { parseEmailList, roleForEmail, roleForToken } from "./roles";
import { resolveCaller } from "./session";

const env = {
  ADMIN_EMAILS: " Boss@Example.com, second@example.com ,",
  STAFF_EMAILS: "ta@example.com,boss@example.com",
};

describe("roleForEmail / roleForToken", () => {
  it("parses comma lists: trimmed, lower-case, no empty entries", () => {
    expect([...parseEmailList(" A@x.com ,, b@Y.com ")]).toEqual(["a@x.com", "b@y.com"]);
    expect(parseEmailList(undefined).size).toBe(0);
  });

  it("admin wins over staff, matching is case-insensitive, everyone else is a student", () => {
    expect(roleForEmail("boss@example.com", env)).toBe("admin");
    expect(roleForEmail("  SECOND@example.COM ", env)).toBe("admin");
    expect(roleForEmail("TA@example.com", env)).toBe("staff");
    expect(roleForEmail("student@example.com", env)).toBe("student");
    expect(roleForEmail("", env)).toBe("student");
    expect(roleForEmail(null, env)).toBe("student");
    expect(roleForEmail("boss@example.com", {})).toBe("student");
  });

  it("only a verified email grants a role", () => {
    expect(roleForToken({ email: "boss@example.com", email_verified: true }, env)).toBe("admin");
    expect(roleForToken({ email: "boss@example.com", email_verified: false }, env)).toBe("student");
    expect(roleForToken({ email: "ta@example.com" }, env)).toBe("student");
  });
});

describe("resolveCaller", () => {
  const token = {
    uid: "u1",
    email: "ta@example.com",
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
      role: "staff",
      realRole: "staff",
      name: "Tal Cohen",
      email: "ta@example.com",
      photoURL: "https://img/p.png",
    });
    expect(store.dump()[paths.user("u1")]).toEqual({
      ...newUserDoc(
        { displayName: "Tal Cohen", email: "ta@example.com", photoURL: "https://img/p.png" },
        42,
      ),
      role: "staff",
    });
  });

  it("writes the role only when it changed and keeps the client's fields", async () => {
    const existing = {
      ...newUserDoc({ displayName: "Tal", email: "ta@example.com", photoURL: null }, 1),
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
    expect((await resolveCaller(token, spy, { env, now })).role).toBe("staff");
    expect(store.dump()[paths.user("u1")]).toMatchObject({
      role: "staff",
      onboardingCompleted: true,
    });
    await resolveCaller(token, spy, { env, now });
    expect(writes).toHaveLength(1); // the second call found the same role: no write

    // Removed from STAFF_EMAILS -> back to student on the next call.
    expect((await resolveCaller(token, spy, { env: {}, now })).role).toBe("student");
    expect(store.dump()[paths.user("u1")]).toMatchObject({ role: "student" });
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
