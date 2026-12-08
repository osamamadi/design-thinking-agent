// Every signed-in screen without an app header shows the signed-in account and a sign-out action,
// the same everywhere, and signing out also forgets a remembered join link.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { he } from "@/i18n/he";
import { clearPendingJoin, peekPendingJoin, savePendingJoin } from "@/lib/flow/pending-join";
import { AccountBarView, WrongAccountNoteView } from "./AccountBar";

const read = (path: string) => readFileSync(path, "utf8");

const memory = () => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
};

describe("AccountBarView", () => {
  const html = (signingOut = false) =>
    renderToStaticMarkup(
      createElement(AccountBarView, {
        name: "Dana Cohen",
        email: "dana@school.example",
        photoURL: null,
        seed: "u1",
        signingOut,
        onSignOut: () => undefined,
      }),
    );

  it("shows the account name, the email left-to-right, and the sign-out button", () => {
    const out = html();
    expect(out).toContain("Dana Cohen");
    expect(out).toContain('dir="ltr"');
    expect(out).toContain("dana@school.example");
    expect(out).toContain(he.shell.signOut);
    expect(out).toContain(`aria-label="${he.flow.account.label}"`);
    expect(out).not.toContain(`disabled=""`);
  });

  it("is disabled and says so while signing out", () => {
    const out = html(true);
    expect(out).toContain(`disabled=""`);
    expect(out).toContain(he.flow.account.signingOut);
  });
});

describe("WrongAccountNoteView (on /join)", () => {
  it("names the signed-in Google account and offers to sign out", () => {
    const out = renderToStaticMarkup(
      createElement(WrongAccountNoteView, {
        email: "wrong@example.com",
        signingOut: false,
        onSignOut: () => undefined,
      }),
    );
    expect(out).toContain(he.join.signedInAs);
    expect(out).toContain("wrong@example.com");
    expect(out).toContain(he.join.wrongAccount);
  });
});

describe("where the account bar is mounted", () => {
  it("is in the shared flow frame (consent, join, rooms list, end screen)", () => {
    expect(read("src/components/flow/FlowFrame.tsx")).toContain("<AccountBar");
    for (const screen of ["consent/ConsentScreen", "join/JoinScreen", "team/TeamScreen", "end/EndScreen"]) {
      expect(read(`src/app/(flow)/${screen}.tsx`)).toContain("<FlowFrame");
    }
  });

  it("is on onboarding, and /join also names the account", () => {
    expect(read("src/app/(auth)/onboarding/OnboardingScreen.tsx")).toContain("<AccountBar");
    expect(read("src/app/(flow)/join/JoinScreen.tsx")).toContain("<WrongAccountNote");
  });
});

describe("signing out", () => {
  it("forgets a remembered join link, so it never carries over to the next account", () => {
    const storage = memory();
    savePendingJoin("123456", Date.now(), storage);
    expect(peekPendingJoin(Date.now(), storage)).toBe("123456");
    clearPendingJoin(storage);
    expect(peekPendingJoin(Date.now(), storage)).toBeNull();
  });

  it("the app's signOut clears the join link and the view, then ends the Firebase session", () => {
    const source = read("src/lib/hooks/auth.tsx");
    const body = source.slice(source.indexOf("const signOut = useCallback"));
    const end = body.indexOf("}, [setView]);");
    const code = body.slice(0, end);
    expect(code).toContain('setView("admin")');
    expect(code.indexOf("clearPendingJoin()")).toBeGreaterThan(-1);
    expect(code.indexOf("clearPendingJoin()")).toBeLessThan(code.indexOf("firebaseSignOut(getClientAuth())"));
  });
});
