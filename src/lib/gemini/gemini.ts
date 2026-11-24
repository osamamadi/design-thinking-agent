// Real Gemini provider (official @google/genai). Server only. Model ONLY from GEMINI_MODEL,
// key ONLY from GEMINI_API_KEY; neither is ever logged or sent to the client.
// Never import from client code (pulls Node-only SDKs).
import { ApiError, GoogleGenAI, type GenerateContentResponse } from "@google/genai";
import { isTransientError } from "@/lib/retry";
import { toChunks, toConfig, toContents } from "./mapping";
import { ModelError, type ModelProvider, type StreamRequest } from "./types";

/** Maps SDK / network errors to a client-safe ModelError. */
export function toModelError(error: unknown): ModelError | Error {
  if (error instanceof ModelError) return error;
  if (error instanceof Error && error.name === "AbortError") return error;
  if (error instanceof ApiError) {
    const transient = error.status === 408 || error.status === 429 || error.status >= 500;
    const code = error.status === 429 ? "rate_limited" : "model_unavailable";
    return new ModelError(code, transient, `Gemini API error ${error.status}`, { cause: error });
  }
  const transient = isTransientError(error);
  return new ModelError(
    transient ? "model_unavailable" : "unknown",
    transient,
    "Gemini call failed",
    {
      cause: error,
    },
  );
}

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
          config: toConfig(request),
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
