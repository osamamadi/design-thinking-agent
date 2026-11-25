// "View as": the pure rules, resolveCaller (only a real admin can lower himself, nobody can
// raise), and the client header helper.
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import type { UserRole } from "@/lib/types";
import { resolveCaller } from "./session";
import { authHeaders, effectiveRole, parseViewAs, VIEW_AS_HEADER } from "./view-as";
import { requestHeaders, setViewAsOverride } from "./view-as-client";

const ROLES: UserRole[] = ["student", "staff", "admin"];

describe("parseViewAs / effectiveRole", () => {
  it("parses the three views case-insensitively; anything else is null", () => {
    expect(parseViewAs("Staff")).toBe("staff");
    expect(parseViewAs(" STUDENT ")).toBe("student");
    expect(parseViewAs("admin")).toBe("admin");
    for (const raw of ["", "root", "admins", "staff,admin", null, undefined, 2, {}, ["admin"]]) {
      expect(parseViewAs(raw)).toBeNull();
    }
  });

  it("is the lower of the two roles and never raises", () => {
    const table: Record<UserRole, Record<UserRole, UserRole>> = {
      student: { student: "student", staff: "student", admin: "student" },
      staff: { student: "student", staff: "staff", admin: "staff" },
      admin: { student: "student", staff: "staff", admin: "admin" },
    };
    for (const real of ROLES) {
      for (const view of ROLES) expect(effectiveRole(real, view)).toBe(table[real][view]);
      for (const junk of [null, undefined, "", "superuser", "ADMIN!"]) {
        expect(effectiveRole(real, junk)).toBe(real);
      }
    }
  });
});

describe("resolveCaller with a view", () => {
  const env = { ADMIN_EMAILS: "boss@example.com", STAFF_EMAILS: "ta@example.com" };
  const token = (email: string) => ({ uid: email.split("@")[0], email, email_verified: true });
  const resolve = (email: string, viewAs?: string | null) => {
    const store = createMemoryStore();
    return resolveCaller(token(email), store, { env, now: () => 1, viewAs }).then((caller) => ({
      caller,
      stored: store.dump()[paths.user(caller.uid)]?.role,
    }));
  };

  it("a real admin is lowered to the view; the stored role stays admin", async () => {
    expect((await resolve("boss@example.com", "staff")).caller).toMatchObject({
      role: "staff",
      realRole: "admin",
    });
    const student = await resolve("boss@example.com", "student");
    expect(student.caller).toMatchObject({ role: "student", realRole: "admin" });
    expect(student.stored).toBe("admin");
    expect((await resolve("boss@example.com")).caller).toMatchObject({
      role: "admin",
      realRole: "admin",
    });
    expect((await resolve("boss@example.com", "garbage")).caller.role).toBe("admin");
  });

  it("students and staff get nothing from the header", async () => {
    for (const view of ["admin", "ADMIN", "staff", "student", "x"]) {
      const s = await resolve("kid@example.com", view);
      expect(s.caller).toMatchObject({ role: "student", realRole: "student" });
      expect(s.stored).toBe("student");
      const t = await resolve("ta@example.com", view);
      expect(t.caller).toMatchObject({ role: "staff", realRole: "staff" });
      expect(t.stored).toBe("staff");
    }
  });

  it("an unverified admin email stays a student whatever the view", async () => {
    const store = createMemoryStore();
    const caller = await resolveCaller(
      { uid: "b", email: "boss@example.com", email_verified: false },
      store,
      { env, viewAs: "admin" },
    );
    expect(caller).toMatchObject({ role: "student", realRole: "student" });
  });
});

describe("client headers", () => {
  afterEach(() => setViewAsOverride(null));

  it("adds x-view-as only while an override is active", () => {
    expect(authHeaders("t")).toEqual({ Authorization: "Bearer t" });
    expect(authHeaders("t", "admin")).toEqual({ Authorization: "Bearer t" });
    expect(authHeaders("t", "staff")).toEqual({
      Authorization: "Bearer t",
      [VIEW_AS_HEADER]: "staff",
    });

    expect(requestHeaders("t")).toEqual({ Authorization: "Bearer t" });
    setViewAsOverride("student");
    expect(requestHeaders("t")).toEqual({ Authorization: "Bearer t", "x-view-as": "student" });
    setViewAsOverride("admin");
    expect(requestHeaders("t")).toEqual({ Authorization: "Bearer t" });
  });
});
