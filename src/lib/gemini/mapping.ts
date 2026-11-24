// Pure mapping between the provider-neutral request/chunks and @google/genai shapes.
// Reads response parts directly (not `chunk.text`) so the SDK never warns about non-text parts.
import {
  FunctionCallingConfigMode,
  Type,
  type Content,
  type FunctionDeclaration,
  type GenerateContentConfig,
  type Part,
} from "@google/genai";
import type { ModelChunk, StreamRequest, ToolDeclaration } from "./types";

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

export function toConfig(request: StreamRequest): GenerateContentConfig {
  const config: GenerateContentConfig = {
    systemInstruction: request.systemPrompt,
    abortSignal: request.signal,
  };
  if (request.tools?.length) {
    config.tools = [{ functionDeclarations: toFunctionDeclarations(request.tools) }];
    // The follow-up asks for text only.
    if (request.toolCalls?.length) {
      config.toolConfig = { functionCallingConfig: { mode: FunctionCallingConfigMode.NONE } };
    }
  }
  return config;
}

/** Text and function-call chunks of one streamed response (thought parts are skipped). */
export function toChunks(response: {
  candidates?: { content?: { parts?: Part[] } }[];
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
  return out;
}
