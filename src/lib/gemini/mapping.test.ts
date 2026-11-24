import { FunctionCallingConfigMode } from "@google/genai";
import { describe, expect, it } from "vitest";
import { TOOL_DECLARATIONS } from "@/lib/agent/tools";
import { toChunks, toConfig, toContents } from "./mapping";
import type { StreamRequest } from "./types";

const request: StreamRequest = {
  systemPrompt: "sys",
  history: [{ role: "user", text: "hi" }],
  currentText: "hi",
  signal: new AbortController().signal,
  tools: TOOL_DECLARATIONS,
};

describe("gemini mapping", () => {
  it("reads text and function-call parts and skips thoughts", () => {
    const chunks = toChunks({
      candidates: [
        {
          content: {
            parts: [
              { text: "thinking...", thought: true },
              { text: "שלום" },
              {
                functionCall: { name: "flag_shortcut_request", args: { kind: "persona" }, id: "x" },
                thoughtSignature: "sig",
              },
              { text: "" },
            ],
          },
        },
      ],
    });
    expect(chunks).toEqual([
      { type: "text", text: "שלום" },
      {
        type: "tool_call",
        name: "flag_shortcut_request",
        args: { kind: "persona" },
        id: "x",
        signature: "sig",
      },
    ]);
    expect(toChunks({})).toEqual([]);
  });

  it("declares the tools and allows calls on the first request", () => {
    const config = toConfig(request);
    const tool = config.tools?.[0];
    const declarations = tool && "functionDeclarations" in tool ? tool.functionDeclarations : [];
    expect(declarations?.map((d) => d.name)).toEqual(TOOL_DECLARATIONS.map((t) => t.name));
    expect(config.toolConfig).toBeUndefined();
    expect(toContents(request)).toEqual([{ role: "user", parts: [{ text: "hi" }] }]);
  });

  it("follow-up: echoes the calls with their signature, answers ok, asks for text only", () => {
    const followUp: StreamRequest = {
      ...request,
      toolCalls: [
        { type: "tool_call", name: "update_artifact", args: { type: "persona" }, signature: "s1" },
      ],
    };
    const contents = toContents(followUp);
    expect(contents).toHaveLength(3);
    expect(contents[1]).toEqual({
      role: "model",
      parts: [
        {
          functionCall: { name: "update_artifact", args: { type: "persona" } },
          thoughtSignature: "s1",
        },
      ],
    });
    expect(contents[2]).toEqual({
      role: "user",
      parts: [{ functionResponse: { name: "update_artifact", response: { ok: true } } }],
    });
    expect(toConfig(followUp).toolConfig?.functionCallingConfig?.mode).toBe(
      FunctionCallingConfigMode.NONE,
    );
  });
});
