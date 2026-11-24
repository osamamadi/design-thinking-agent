// Model provider interface used by /api/chat. Real: Gemini (`gemini.ts`). Fake: `fake.ts`.
import type { ChatErrorCode } from "@/lib/types";

export interface ModelTurn {
  role: "user" | "model";
  text: string;
}

export interface StreamRequest {
  systemPrompt: string;
  /** Oldest first; the last turn is the student's new message. */
  history: ModelTurn[];
  /** The new student message alone (the last history turn may merge earlier unanswered ones). */
  currentText: string;
  signal: AbortSignal;
}

export interface ModelProvider {
  readonly name: string;
  /** Yields text chunks. Must stop (throw an AbortError or return) once `signal` aborts. */
  stream(request: StreamRequest): AsyncIterable<string>;
}

/** Provider error with a client-safe code. `transient` decides whether it is retried. */
export class ModelError extends Error {
  constructor(
    readonly code: ChatErrorCode,
    readonly transient: boolean,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "ModelError";
  }
}
