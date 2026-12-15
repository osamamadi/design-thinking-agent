// Admin has no home page: "home" (nav item and logo) leads to /admin (docs/rooms-contract-update-2.md).
import { describe, expect, it } from "vitest";
import { homeHref, itemsFor } from "./NavLinks";

describe("nav links", () => {
  it("home is /admin for an admin, / for a student or while the role is unknown", () => {
    expect(homeHref("admin")).toBe("/admin");
    expect(homeHref("student")).toBe("/");
    expect(homeHref(null)).toBe("/");
  });

  it("admin: home (= /admin, sub-paths too) and settings, no duplicate /admin link", () => {
    const items = itemsFor("admin");
    expect(items.map((i) => i.href)).toEqual(["/admin", "/settings"]);
    expect(items[0].prefix).toBe(true);
  });

  it("student: home, project, the tutorial replay, settings", () => {
    expect(itemsFor("student").map((i) => i.href)).toEqual([
      "/",
      "/chat",
      "/how-it-works",
      "/settings",
    ]);
  });
});
