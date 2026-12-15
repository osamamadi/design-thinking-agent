// Real Gemini provider (official @google/genai). Server only. Model ONLY from GEMINI_MODEL,
// key ONLY from GEMINI_API_KEY; neither is ever logged or sent to the client.
// Never import from client code (pulls Node-only SDKs).
import { GoogleGenAI, type GenerateContentResponse } from "@google/genai";
import { toModelError } from "./errors";
import { toChunks, toConfig, toContents } from "./mapping";
import { ModelError, type ModelProvider, type StreamRequest } from "./types";

export { toModelError };

export function createGeminiProvider(): ModelProvider {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!apiKey || !model) {
    throw new ModelError("model_unavailable", false, "GEMINI_API_KEY or GEMINI_MODEL is not set");
  }
  const ai = new GoogleGenAI({ apiKey });
  return {
    name: "gemini",
    async *stream(request: StreamRequest) {
      const { signal } = request;
      let response: AsyncGenerator<GenerateContentResponse>;
      try {
        response = await ai.models.generateContentStream({
          model,
          contents: toContents(request),
          config: toConfig(request, model),
        });
      } catch (error) {
        throw toModelError(error);
      }
      try {
        for await (const chunk of response) {
          if (signal.aborted) return;
          yield* toChunks(chunk);
        }
      } catch (error) {
        if (signal.aborted) return;
        throw toModelError(error);
      }
    },
  };
}
