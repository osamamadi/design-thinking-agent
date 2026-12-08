// Scripted model for LOCAL end-to-end tests only (docs/E2E-LOCAL.md). Server only. Used by
// getModelProvider when DTA_SCRIPTED_MODEL is set, which src/lib/firebase/dev-switches.ts refuses
// in production and against a non-demo project. No network, no API key, deterministic.
//
// It reuses the evals' conversation scripts (read from evals/ at first use, never bundled):
// - a student message that is one of the Empathy conversation messages gets the Empathy dry
//   companion of evals/empathy/conversations.ts (dryConversationProvider, same rules);
// - a message of a stage conversation (evals/<stage>/conversations/*.json) gets that turn's `dry`
//   reply and tool calls (diligent-team first);
// - anything else gets a short generic question and no tool call.
// The match is on the exact text (spaces collapsed), so QA pastes the scripted messages in order.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { isShortcutRequest, mentionsSource, studentWrotePersona } from "@/lib/stage/student-input";
import type { ModelChunk, ModelProvider, StreamRequest } from "./types";

export interface ScriptedCall {
  name: string;
  args: Record<string, unknown>;
}

export interface ScriptedReply {
  reply: string;
  calls: ScriptedCall[];
}

/** Where a known student message comes from. */
type Entry =
  | { kind: "stage"; script: string; reply: ScriptedReply }
  | { kind: "empathy"; diligent: boolean; earlier: string[] };

export type ScriptIndex = Map<string, Entry>;

/** Stage directories with `conversations/*.json` stage scripts, in workshop order. */
export const SCRIPTED_STAGES = [
  "define",
  "ideate-divergent",
  "ideate-convergent",
  "prototype",
  "test",
] as const;

export const FALLBACK_REPLY = "(scripted) קיבלתי. מה עוד אתם יודעים על זה?";
export const FOLLOW_UP_REPLY = "(scripted) רשמתי. מה הצעד הבא שלכם?";

const normalize = (text: string) => text.replace(/\s+/gu, " ").trim();

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function asReply(value: unknown, file: string): ScriptedReply {
  if (!isRecord(value) || typeof value.reply !== "string" || !Array.isArray(value.calls)) {
    throw new Error(`${file}: invalid dry reply`);
  }
  const calls = value.calls.map((c): ScriptedCall => {
    if (!isRecord(c) || typeof c.name !== "string" || !isRecord(c.args)) {
      throw new Error(`${file}: invalid dry call`);
    }
    return { name: c.name, args: c.args };
  });
  return { reply: value.reply, calls };
}

async function jsonFiles(dir: string): Promise<{ file: string; raw: unknown }[]> {
  const names = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  // diligent-team first: when two scripts share a message, the diligent reply wins.
  names.sort((a, b) => Number(b.startsWith("diligent")) - Number(a.startsWith("diligent")));
  return Promise.all(
    names.map(async (name) => ({
      file: path.join(dir, name),
      raw: JSON.parse(await readFile(path.join(dir, name), "utf8")) as unknown,
    })),
  );
}

/** Reads every conversation script under `evalsDir` (default: <cwd>/evals). */
export async function loadScriptIndex(evalsDir: string): Promise<ScriptIndex> {
  const index: ScriptIndex = new Map();
  const add = (message: unknown, entry: Entry) => {
    if (typeof message !== "string") return;
    const key = normalize(message);
    if (key && !index.has(key)) index.set(key, entry);
  };

  for (const { file, raw } of await jsonFiles(path.join(evalsDir, "empathy", "conversations"))) {
    if (!isRecord(raw) || !Array.isArray(raw.messages)) throw new Error(`${file}: invalid`);
    const messages = raw.messages.filter((m): m is string => typeof m === "string");
    const diligent = raw.kind === "diligent-student";
    messages.forEach((m, i) =>
      add(m, { kind: "empathy", diligent, earlier: messages.slice(0, i + 1) }),
    );
  }
  for (const stage of SCRIPTED_STAGES) {
    for (const { file, raw } of await jsonFiles(path.join(evalsDir, stage, "conversations"))) {
      if (!isRecord(raw) || !Array.isArray(raw.messages) || !Array.isArray(raw.dry)) {
        throw new Error(`${file}: invalid`);
      }
      const dry = raw.dry;
      const script = `${stage}/${String(raw.id)}`;
      raw.messages.forEach((m, i) =>
        add(m, { kind: "stage", script, reply: asReply(dry[i], file) }),
      );
    }
  }
  return index;
}

/** The Empathy dry companion (same rules as evals/empathy/conversations.ts dryConversationProvider). */
function empathyReply(text: string, entry: Extract<Entry, { kind: "empathy" }>): ScriptedReply {
  const calls: ScriptedCall[] = [];
  if (isShortcutRequest(text))
    calls.push({ name: "flag_shortcut_request", args: { kind: "persona" } });
  if (mentionsSource(text)) calls.push({ name: "record_evidence", args: { source: "interviews" } });
  if (entry.diligent) {
    if (studentWrotePersona(entry.earlier)) {
      calls.push({ name: "update_artifact", args: { type: "persona", content: text } });
    }
    calls.push({
      name: "suggest_stage_transition",
      args: { to: "define", reason: "(dry) פרסונה שנכתבה על ידכם ומבוססת על ראיונות" },
    });
  }
  return { reply: "(dry) קיבלתי. איך אתם יודעים את זה?", calls };
}

/** The scripted answer to one student message (pure, for tests). */
export function scriptedReply(index: ScriptIndex, currentText: string): ScriptedReply {
  const entry = index.get(normalize(currentText));
  if (!entry) return { reply: FALLBACK_REPLY, calls: [] };
  if (entry.kind === "empathy") return empathyReply(currentText, entry);
  return entry.reply;
}

/** Text first, then the tool calls (what a real model stream looks like to the chat turn). */
export function toChunks(reply: ScriptedReply): ModelChunk[] {
  return [
    ...(reply.reply ? [{ type: "text" as const, text: reply.reply }] : []),
    ...reply.calls.map((c) => ({ type: "tool_call" as const, name: c.name, args: c.args })),
  ];
}

export function createScriptedProvider(
  evalsDir: string = path.join(process.cwd(), "evals"),
): ModelProvider {
  let loading: Promise<ScriptIndex> | undefined;
  const index = () => (loading ??= loadScriptIndex(evalsDir));
  return {
    name: "scripted",
    async *stream(request: StreamRequest) {
      // A follow-up after a tools-only reply asks for text only.
      const reply = request.toolCalls?.length
        ? { reply: FOLLOW_UP_REPLY, calls: [] }
        : scriptedReply(await index(), request.currentText);
      for (const chunk of toChunks(reply)) {
        if (request.signal.aborted) return;
        yield chunk;
      }
    },
  };
}
