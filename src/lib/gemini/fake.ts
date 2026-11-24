// Deterministic fake model for local dev and QA (GEMINI_FAKE=1). Streams a fixed Hebrew/English
// reply word by word with small delays and honours abort. Trigger texts in the student message:
//   [[fail]]       -> fails before the first token with a non-transient error (error + retry path)
//   [[flaky]]      -> fails twice with a transient error, then succeeds (exercises server retry)
//   [[slow]]       -> 300ms per token instead of 40ms (time to press stop)
//   [[fail-mid]]   -> fails after a few tokens (mid-stream error, not retried)
import { ModelError, type ModelProvider, type StreamRequest } from "./types";

export const FAKE_FAIL_TRIGGER = "[[fail]]";
export const FAKE_FLAKY_TRIGGER = "[[flaky]]";
export const FAKE_SLOW_TRIGGER = "[[slow]]";
export const FAKE_FAIL_MID_TRIGGER = "[[fail-mid]]";

export interface FakeProviderOptions {
  tokenDelayMs?: number;
  slowTokenDelayMs?: number;
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
}

function abortError(): Error {
  const error = new Error("Aborted");
  error.name = "AbortError";
  return error;
}

function sleepWithSignal(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError());
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/** The full fake reply for a given student message (deterministic). */
export function fakeReply(studentText: string, turnNumber: number): string {
  const preview = Array.from(studentText.replace(/\s+/g, " ").trim()).slice(0, 60).join("");
  return [
    `**(Fake companion, turn ${turnNumber})** שמעתי: "${preview}".`,
    "",
    "לפני שנמשיך, כמה שאלות:",
    "- מי בדיוק המשתמש שאתם חושבים עליו?",
    "- מה ראיתם או שמעתם ממנו שגרם לכם לחשוב כך?",
    "",
    "In *Design Thinking* we start with **Empathy**. מה הייתם שואלים אותו בראיון הבא?",
  ].join("\n");
}

/** Splits into word + trailing whitespace chunks so the stream looks like real tokens. */
export function tokenize(text: string): string[] {
  return text.match(/\S+\s*|\s+/g) ?? [];
}

let flakyFailures = 0;

export function createFakeProvider(options: FakeProviderOptions = {}): ModelProvider {
  const sleep = options.sleep ?? sleepWithSignal;
  const delay = options.tokenDelayMs ?? 40;
  const slowDelay = options.slowTokenDelayMs ?? 300;
  return {
    name: "fake",
    async *stream({ history, signal }: StreamRequest) {
      const last = history.at(-1)?.text ?? "";
      if (last.includes(FAKE_FAIL_TRIGGER)) {
        await sleep(200, signal);
        throw new ModelError("model_unavailable", false, "Fake provider: forced failure");
      }
      if (last.includes(FAKE_FLAKY_TRIGGER) && flakyFailures < 2) {
        flakyFailures++;
        throw new ModelError("rate_limited", true, "Fake provider: forced transient failure");
      }
      flakyFailures = 0;
      const turnNumber = history.filter((turn) => turn.role === "user").length;
      const tokens = tokenize(fakeReply(last, turnNumber));
      const perToken = last.includes(FAKE_SLOW_TRIGGER) ? slowDelay : delay;
      for (const [index, token] of tokens.entries()) {
        if (last.includes(FAKE_FAIL_MID_TRIGGER) && index === 5) {
          throw new ModelError(
            "model_unavailable",
            false,
            "Fake provider: forced mid-stream failure",
          );
        }
        await sleep(perToken, signal);
        yield token;
      }
    },
  };
}
