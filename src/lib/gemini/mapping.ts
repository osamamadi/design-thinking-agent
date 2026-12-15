// Pure mapping between the provider-neutral request/chunks and @google/genai shapes.
// Reads response parts directly (not `chunk.text`) so the SDK never warns about non-text parts.
import {
  FunctionCallingConfigMode,
  ThinkingLevel,
  Type,
  type Content,
  type FunctionDeclaration,
  type GenerateContentConfig,
  type GenerateContentResponseUsageMetadata,
  type Part,
  type ThinkingConfig,
} from "@google/genai";
import type { ModelChunk, ModelUsage, StreamRequest, ToolDeclaration } from "./types";

export function toFunctionDeclarations(tools: ToolDeclaration[]): FunctionDeclaration[] {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: {
      type: Type.OBJECT,
      properties: Object.fromEntries(
        Object.entries(tool.parameters.properties).map(([key, p]) => [
          key,
          { type: Type.STRING, description: p.description, ...(p.enum ? { enum: p.enum } : {}) },
        ]),
      ),
      required: tool.parameters.required,
    },
  }));
}

export function toContents(request: StreamRequest): Content[] {
  const contents: Content[] = request.history.map((turn) => ({
    role: turn.role,
    parts: [{ text: turn.text }],
  }));
  const calls = request.toolCalls ?? [];
  if (calls.length > 0) {
    contents.push({
      role: "model",
      parts: calls.map((call) => ({
        functionCall: { name: call.name, args: call.args, ...(call.id ? { id: call.id } : {}) },
        ...(call.signature ? { thoughtSignature: call.signature } : {}),
      })),
    });
    contents.push({
      role: "user",
      parts: calls.map((call) => ({
        functionResponse: {
          name: call.name,
          response: { ok: true },
          ...(call.id ? { id: call.id } : {}),
        },
      })),
    });
  }
  return contents;
}

/**
 * Low thinking (fewer output tokens). Gemini 3+ takes `thinkingLevel` (installed SDK:
 * ThinkingConfig.thinkingLevel); Gemini 1.x / 2.x models only know `thinkingBudget`, so they keep
 * their default rather than get a field they reject.
 */
export function thinkingConfigFor(model: string | undefined): ThinkingConfig | undefined {
  if (!model || /^(models\/)?gemini-[12]\./u.test(model)) return undefined;
  return { thinkingLevel: ThinkingLevel.LOW };
}

export function toConfig(request: StreamRequest, model?: string): GenerateContentConfig {
  const config: GenerateContentConfig = {
    systemInstruction: request.systemPrompt,
    abortSignal: request.signal,
  };
  const thinking = thinkingConfigFor(model);
  if (thinking) config.thinkingConfig = thinking;
  if (request.tools?.length) {
    config.tools = [{ functionDeclarations: toFunctionDeclarations(request.tools) }];
    // The follow-up asks for text only.
    if (request.toolCalls?.length) {
      config.toolConfig = { functionCallingConfig: { mode: FunctionCallingConfigMode.NONE } };
    }
  }
  return config;
}

const tokens = (value: number | undefined) =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;

/** Counts only (the SDK's usage metadata of a response chunk). */
export function toUsage(meta: GenerateContentResponseUsageMetadata): ModelUsage {
  return {
    inputTokens: tokens(meta.promptTokenCount),
    outputTokens: tokens(meta.candidatesTokenCount),
    thoughtsTokens: tokens(meta.thoughtsTokenCount),
    cachedTokens: tokens(meta.cachedContentTokenCount),
  };
}

/**
 * Text and function-call chunks of one streamed response (thought parts are skipped), then a
 * usage chunk when the response carries usage metadata.
 */
export function toChunks(response: {
  candidates?: { content?: { parts?: Part[] } }[];
  usageMetadata?: GenerateContentResponseUsageMetadata;
}): ModelChunk[] {
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const out: ModelChunk[] = [];
  for (const part of parts) {
    if (part.thought) continue;
    if (part.functionCall?.name) {
      out.push({
        type: "tool_call",
        name: part.functionCall.name,
        args: part.functionCall.args ?? {},
        ...(part.functionCall.id ? { id: part.functionCall.id } : {}),
        ...(part.thoughtSignature ? { signature: part.thoughtSignature } : {}),
      });
    } else if (typeof part.text === "string" && part.text) {
      out.push({ type: "text", text: part.text });
    }
  }
  if (response.usageMetadata) out.push({ type: "usage", usage: toUsage(response.usageMetadata) });
  return out;
}
