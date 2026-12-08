// Every /dev/* page 404s in production through ONE guard: src/app/dev/layout.tsx. This test fails
// when a page whose URL starts with /dev lives outside src/app/dev (so outside that layout, for
// example in a route group), or when the layout loses its guard.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import DevLayout from "./layout";

const APP = join(process.cwd(), "src", "app");
const DEV = join(APP, "dev");

function pages(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return pages(path);
    return /^page\.(tsx|ts|jsx|js|mdx)$/.test(entry.name) ? [path] : [];
  });
}

/** The URL of a page file: route groups "(x)" and private "_x" folders do not count. */
function urlOf(file: string): string {
  const segments = relative(APP, file).split(sep).slice(0, -1);
  return "/" + segments.filter((s) => !(s.startsWith("(") && s.endsWith(")"))).join("/");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the /dev guard", () => {
  it("every page under /dev lives in src/app/dev (under the guarding layout)", () => {
    const all = pages(APP);
    const devUrls = all.filter((file) => /^\/dev(\/|$)/.test(urlOf(file)));
    expect(devUrls.length).toBeGreaterThan(0);
    const outside = devUrls.filter((file) => !file.startsWith(DEV + sep));
    expect(outside.map((file) => relative(process.cwd(), file))).toEqual([]);
  });

  it("every page in src/app/dev keeps its own production guard (second layer)", () => {
    const missing = pages(DEV).filter((file) => {
      const source = readFileSync(file, "utf8");
      return !(source.includes('process.env.NODE_ENV === "production"') && source.includes("notFound()"));
    });
    expect(missing.map((file) => relative(process.cwd(), file))).toEqual([]);
  });

  it("the layout 404s in production and renders its children otherwise", () => {
    const child = createElement("p", null, "lab");
    vi.stubEnv("NODE_ENV", "production");
    expect(() => DevLayout({ children: child, params: Promise.resolve({}) })).toThrow(/404/);
    vi.stubEnv("NODE_ENV", "development");
    expect(DevLayout({ children: child, params: Promise.resolve({}) })).toBe(child);
  });
});
