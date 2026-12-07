// Structure test for firestore.rules (no emulator, no extra dependency): parses the match blocks
// and their `allow` statements as text and checks them against docs/phase-3-contract.md (Step 3) and docs/rooms-contract.md.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { paths } from "@/lib/data/paths";
import { newUserDoc } from "@/lib/data/users";

interface Block {
  path: string;
  allows: string[];
  children: Block[];
}

const RULES = readFileSync(new URL("../../../firestore.rules", import.meta.url), "utf8");

/** Match blocks (nested) with their own `allow` statements, whitespace-normalised. */
function parseRules(source: string): Block {
  const text = source.replace(/\/\/.*$/gm, "");
  const root: Block = { path: "", allows: [], children: [] };
  const stack: (Block | null)[] = [root]; // null = a non-match block (function, map literal)
  const nearestMatch = () => stack.findLast((b): b is Block => b !== null) ?? root;
  // A match path holds braces itself (`{uid}`), so match headers are one token.
  const tokens = /match\s+(\S+)\s*\{|\{|\}|;/g;
  let start = 0;
  for (let token = tokens.exec(text); token; token = tokens.exec(text)) {
    const end = token.index + token[0].length;
    if (token[1]) {
      const block: Block = { path: token[1], allows: [], children: [] };
      nearestMatch().children.push(block);
      stack.push(block);
    } else if (token[0] === "{") {
      stack.push(null);
    } else if (token[0] === "}") {
      stack.pop();
    } else {
      const statement = text.slice(start, token.index).trim().replace(/\s+/g, " ");
      const top = stack.at(-1);
      if (statement.startsWith("allow ") && top) top.allows.push(statement);
    }
    start = end;
  }
  return root;
}

const root = parseRules(RULES);
const documents =
  root.children[0]?.path === "/databases/{database}/documents" ? root.children[0] : null;

function block(...segments: string[]): Block {
  let current = documents;
  for (const segment of segments)
    current = current?.children.find((c) => c.path === segment) ?? null;
  if (!current) throw new Error(`no match block ${segments.join(" ")}`);
  return current;
}

const isWrite = (allow: string) => /^allow [^:]*\b(write|create|update|delete)\b/.test(allow);
const listIn = (text: string) =>
  [...text.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort((a, b) => a.localeCompare(b));

function allBlocks(b: Block): Block[] {
  return [b, ...b.children.flatMap(allBlocks)];
}

describe("firestore.rules", () => {
  it("has exactly the contract's top-level collections", () => {
    expect(documents).not.toBeNull();
    expect(documents?.children.map((c) => c.path).sort()).toEqual(
      [
        `/${paths.users()}/{uid}`,
        `/${paths.workshops()}/{workshopId}`,
        "/joinCodes/{code}",
        `/${paths.roomSecret("{teamId}")}`,
        "/roomSummaries/{workshopId}",
        "/throttles/{key}",
        `/${paths.teams()}/{teamId}`,
        `/${paths.projects()}/{projectId}`,
        `/${paths.briefs()}/{projectId}`,
        "/questionnaires/{id}",
      ].sort(),
    );
  });

  it("questionnaire answers are closed to every client (server only)", () => {
    expect(block("/questionnaires/{id}").allows).toEqual(["allow read, write: if false"]);
    expect(block("/questionnaires/{id}").children).toEqual([]);
  });

  it("briefs and their versions are closed to every client (server only)", () => {
    const briefs = `/${paths.brief({ projectId: "{projectId}" })}`;
    expect(block(briefs).allows).toEqual(["allow read, write: if false"]);
    expect(block(briefs).children.map((c) => c.path)).toEqual(["/versions/{versionId}"]);
    expect(block(briefs, "/versions/{versionId}").allows).toEqual(["allow read, write: if false"]);
    expect(block(briefs, "/versions/{versionId}").children).toEqual([]);
    expect(paths.briefVersion({ projectId: "p" }, "v")).toBe("briefs/p/versions/v");
    // Nothing else names the collection, so no other rule can open it.
    const named = allBlocks(documents ?? root).filter((b) => b.path.includes("briefs"));
    expect(named.map((b) => b.path)).toEqual([briefs]);
  });

  it("users: own doc only, create in the newUserDoc shape, update onboardingCompleted only", () => {
    const users = block("/users/{uid}");
    expect(users.children).toEqual([]); // the old conversations tree is gone
    expect(users.allows).toContain("allow read: if isOwner(uid)");
    expect(users.allows).toContain("allow create: if isOwner(uid) && isValidNewUser()");
    expect(users.allows).toContain("allow delete: if false");
    const update = users.allows.filter((a) => a.startsWith("allow update:"));
    expect(update).toHaveLength(1);
    const keys = /affectedKeys\(\)\.hasOnly\(\[([^\]]*)\]\)/.exec(update[0])?.[1] ?? "";
    expect(listIn(keys)).toEqual(["onboardingCompleted"]);
    expect(update[0]).toContain("isOwner(uid)");
  });

  it("the client create keys are exactly the keys of newUserDoc (no role/consent/workshop)", () => {
    const fn = /function isValidNewUser\(\)[\s\S]*?d\.keys\(\)\.hasOnly\(\[([^\]]*)\]\)/.exec(
      RULES,
    );
    const allowed = listIn(fn?.[1] ?? "");
    const seed = { displayName: "a", email: "b", photoURL: null };
    expect(allowed).toEqual(Object.keys(newUserDoc(seed, 0)).sort((a, b) => a.localeCompare(b)));
    for (const serverOnly of ["role", "researchConsent", "activeWorkshop"]) {
      expect(allowed).not.toContain(serverOnly);
    }
  });

  it("workshops, join codes, room secrets, room summaries and throttles are closed to the browser", () => {
    const closed = [
      "/workshops/{workshopId}",
      "/joinCodes/{code}",
      `/${paths.roomSecret("{teamId}")}`,
      `/${paths.roomSummary("{workshopId}")}`,
      `/${paths.throttle("{key}")}`,
    ];
    for (const path of closed) {
      expect(block(path).allows).toEqual(["allow read, write: if false"]);
      expect(block(path).children).toEqual([]);
    }
  });

  it("the old teamCodes collection is gone completely", () => {
    expect(RULES).not.toMatch(/teamCodes/);
    expect(Object.keys(paths)).not.toContain("teamCode");
  });

  it("no rule anywhere lets a client touch roomSecrets (only the deny-all block names it)", () => {
    const named = allBlocks(documents ?? root).filter((b) => b.path.includes("roomSecrets"));
    expect(named.map((b) => b.path)).toEqual(["/roomSecrets/{teamId}"]);
    expect(RULES.replace(/\/\/.*$/gm, "").match(/roomSecrets/g)).toHaveLength(1);
  });

  it("teams and projects: members read, nobody writes", () => {
    for (const path of ["/teams/{teamId}", "/projects/{projectId}"]) {
      expect(block(path).allows).toEqual([
        "allow read: if signedIn() && request.auth.uid in resource.data.memberIds",
        "allow write: if false",
      ]);
    }
  });

  it("messages and events: readable by members of the parent project, never writable", () => {
    expect(block("/projects/{projectId}").children.map((c) => c.path)).toEqual([
      "/messages/{messageId}",
      "/events/{eventId}",
    ]);
    for (const child of ["/messages/{messageId}", "/events/{eventId}"]) {
      expect(block("/projects/{projectId}", child).allows).toEqual([
        "allow read: if isProjectMember(projectId)",
        "allow write: if false",
      ]);
    }
    expect(RULES.replace(/\s+/g, " ")).toMatch(
      /function isProjectMember\(projectId\) \{ return signedIn\(\) && request\.auth\.uid in get\(\/databases\/\$\(database\)\/documents\/projects\/\$\(projectId\)\)\.data\.memberIds; \}/,
    );
  });

  it("no client write anywhere except the users doc", () => {
    for (const b of allBlocks(documents ?? root)) {
      if (b.path === "/users/{uid}") continue;
      for (const allow of b.allows.filter(isWrite)) expect(allow).toMatch(/: if false$/);
    }
  });
});
