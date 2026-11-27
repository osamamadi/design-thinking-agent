// Test helpers for the Phase 3 turn tests: a two-member team with its project, a settable clock,
// and providers that block or fail on demand. Not a test file.
import { createMemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import type { DocData } from "@/lib/data/store";
import { toProject } from "@/lib/data/convert";
import { toTeam } from "@/lib/data/convert-team";
import { ModelError, type ModelProvider } from "@/lib/gemini/types";
import { projectSeed, ref, text } from "./turn-test-utils";
import { startChatTurn } from "./turn";

/** 2026-11-25 12:00 in Jerusalem. */
export const NOON = Date.UTC(2026, 10, 25, 10);
export const MINUTE = 60_000;

export function replyProvider(reply = "מה עוד שמעתם?"): ModelProvider {
  return {
    name: "test",
    async *stream() {
      yield text(reply);
    },
  };
}

export function failingProvider(): ModelProvider {
  return {
    name: "test",
    async *stream() {
      throw new ModelError("model_unavailable", false, "down");
    },
  };
}

/** Streams nothing until `open()` is called (a reply that is still being written). */
export function gatedProvider(): { provider: ModelProvider; open: () => void } {
  let open = () => {};
  const gate = new Promise<void>((resolve) => (open = resolve));
  return {
    open: () => open(),
    provider: {
      name: "test",
      async *stream() {
        await gate;
        yield text("ומה הלאה?");
      },
    },
  };
}

export interface SendOptions {
  uid?: string;
  name?: string;
  text?: string;
  pasted?: boolean;
  pastedLength?: number;
  signal?: AbortSignal;
}

export function teamWorld(project: DocData = {}, team: DocData = {}, extra: DocData = {}) {
  const store = createMemoryStore({
    ...projectSeed(project, ["u1", "u2"]),
    [paths.team("t1")]: {
      workshopId: "w1",
      name: "T",
      passwordSet: true,
      memberIds: ["u1", "u2"],
      members: [],
      projectId: "p1",
      dailyReplies: { day: "", count: 0 },
      createdBy: "u1",
      createdAt: 1,
      ...team,
    },
    ...(extra as Record<string, DocData>),
  });
  let clock = NOON;
  const send = (provider: ModelProvider, messageId: string, options: SendOptions = {}) =>
    startChatTurn(
      {
        store,
        provider,
        systemPrompt: async () => "system",
        now: () => clock,
        sleep: async () => {},
      },
      {
        uid: options.uid ?? "u1",
        authorName: options.name ?? "Dana Cohen",
        userSeed: { displayName: options.name ?? "Dana Cohen", email: null, photoURL: null },
        body: {
          projectId: "p1",
          messageId,
          text: options.text ?? "ראיינו שתי סטודנטיות",
          pasted: options.pasted ?? false,
          pastedLength: options.pastedLength ?? 0,
        },
        signal: options.signal ?? new AbortController().signal,
      },
    );
  return {
    store,
    send,
    setClock: (value: number) => (clock = value),
    advance: (ms: number) => (clock += ms),
    project: () => toProject("p1", store.dump()[paths.project(ref)]),
    team: () => toTeam("t1", store.dump()[paths.team("t1")]),
    message: (id: string) => store.dump()[paths.message(ref, id)],
    event: (id: string) => store.dump()[paths.event(ref, id)],
    events: () =>
      Object.entries(store.dump())
        .filter(([path]) => path.startsWith(`${paths.events(ref)}/`))
        .map(([, data]) => data),
  };
}
