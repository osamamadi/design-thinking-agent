import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createScriptedProvider,
  FALLBACK_REPLY,
  FOLLOW_UP_REPLY,
  loadScriptIndex,
  scriptedReply,
} from "./scripted";
import type { ModelChunk, StreamRequest } from "./types";

const EVALS = path.join(process.cwd(), "evals");

const request = (currentText: string, extra: Partial<StreamRequest> = {}): StreamRequest => ({
  systemPrompt: "system",
  history: [{ role: "user", text: currentText }],
  currentText,
  signal: new AbortController().signal,
  ...extra,
});

async function chunks(stream: AsyncIterable<ModelChunk>): Promise<ModelChunk[]> {
  const out: ModelChunk[] = [];
  for await (const c of stream) out.push(c);
  return out;
}

describe("scripted model", () => {
  it("answers a stage script message with that turn's dry reply and tool calls", async () => {
    const index = await loadScriptIndex(EVALS);
    const { default: define } =
      await import("../../../evals/define/conversations/diligent-team.json");
    const reply = scriptedReply(index, ` ${define.messages[1]}  `);
    expect(reply).toEqual({ reply: define.dry[1].reply, calls: define.dry[1].calls });
  });

  it("answers Empathy messages like the evals' dry companion (source, persona, transition)", async () => {
    const index = await loadScriptIndex(EVALS);
    const { default: empathy } =
      await import("../../../evals/empathy/conversations/diligent-student.json");
    const names = empathy.messages.map((m: string) =>
      scriptedReply(index, m).calls.map((c) => c.name),
    );
    expect(names.some((n: string[]) => n.includes("record_evidence"))).toBe(true);
    expect(names.some((n: string[]) => n.includes("update_artifact"))).toBe(true);
    expect(names.every((n: string[]) => n.includes("suggest_stage_transition"))).toBe(true);
  });

  it("answers any other message with a generic question and no tool call", async () => {
    const index = await loadScriptIndex(EVALS);
    expect(scriptedReply(index, "something nobody scripted")).toEqual({
      reply: FALLBACK_REPLY,
      calls: [],
    });
  });

  it("streams text then tool calls, and text only on a follow-up", async () => {
    const provider = createScriptedProvider(EVALS);
    const { default: test } = await import("../../../evals/test/conversations/diligent-team.json");
    const first = await chunks(provider.stream(request(test.messages[0])));
    expect(first[0]).toEqual({ type: "text", text: test.dry[0].reply });
    expect(first.slice(1).map((c) => c.type === "tool_call" && c.name)).toEqual(
      test.dry[0].calls.map((c: { name: string }) => c.name),
    );
    const follow = await chunks(
      provider.stream(
        request(test.messages[0], { toolCalls: [{ type: "tool_call", name: "x", args: {} }] }),
      ),
    );
    expect(follow).toEqual([{ type: "text", text: FOLLOW_UP_REPLY }]);
  });
});

describe("getModelProvider switch", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("uses the scripted model in a safe dev setup, without a Gemini key", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DTA_SCRIPTED_MODEL", "1");
    vi.stubEnv("FIREBASE_PROJECT_ID", "demo-dta");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GEMINI_MODEL", "");
    const { getModelProvider } = await import("./index");
    expect(getModelProvider().name).toBe("scripted");
  });

  it("throws in production instead of falling back to Gemini", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DTA_SCRIPTED_MODEL", "1");
    vi.stubEnv("FIREBASE_PROJECT_ID", "demo-dta");
    const { getModelProvider } = await import("./index");
    expect(() => getModelProvider()).toThrow(/production/);
  });

  it("throws against the real project", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DTA_SCRIPTED_MODEL", "1");
    vi.stubEnv("FIREBASE_PROJECT_ID", "design-thinking-agent");
    const { getModelProvider } = await import("./index");
    expect(() => getModelProvider()).toThrow(/real project/);
  });

  it("is off by default (Gemini, which needs its key)", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DTA_SCRIPTED_MODEL", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GEMINI_MODEL", "");
    const { getModelProvider } = await import("./index");
    expect(() => getModelProvider()).toThrow(/GEMINI_API_KEY/);
  });
});
