// Phase 3 chat turn: research events and author labels in the model history.
import { describe, expect, it } from "vitest";
import { paths } from "@/lib/data/paths";
import { ModelError, type ModelProvider } from "@/lib/gemini/types";
import type { Message } from "@/lib/types";
import { authorLabel, toModelHistory } from "./history";
import { call, collect, ref, scriptedProvider, text } from "./turn-test-utils";
import { MINUTE, NOON, replyProvider, teamWorld } from "./turn-world";

const PERSONA = "נועה, סטודנטית שעובדת בערב";
const OWN_TEXT =
  "נועה היא סטודנטית שעובדת בערב בחנות ומגיעה לספרייה רק אחרי העבודה, כי בבית אין לה שקט ללמוד. מהראיונות שערכנו שמענו שהיא מתוסכלת מכך שחדרי הלימוד הקבוצתיים נסגרים מוקדם מדי ולכן היא לומדת הרבה בבית קפה";

describe("research events of a chat turn", () => {
  it("message_sent carries the stage, length and the paste flag from the request, once", async () => {
    const w = teamWorld();
    await collect(
      await w.send(replyProvider(), "m1", { text: "שלום לכם", pasted: true, pastedLength: 99 }),
    );
    expect(w.event("message_sent-m1")).toEqual({
      type: "message_sent",
      at: NOON,
      authorUid: "u1",
      data: { stage: "empathy", length: 8, pasted: true, pastedLength: 8, briefVersionId: "" },
    });

    await collect(await w.send(replyProvider(), "m2", { text: "עוד", pastedLength: 3 }));
    expect(w.event("message_sent-m2")).toMatchObject({
      data: { pasted: false, pastedLength: 0, length: 3 },
    });

    // A resend of m1 writes nothing new.
    const before = w.events().length;
    await collect(await w.send(replyProvider(), "m1", { text: "שלום לכם" }));
    expect(w.events()).toHaveLength(before);
    expect(w.events().filter((e) => e.type === "message_sent")).toHaveLength(2);
  });

  it("session_start: first message of a member, then only after 30+ minutes of silence", async () => {
    const w = teamWorld();
    await collect(await w.send(replyProvider(), "m1"));
    expect(w.event("session_start-m1")).toEqual({
      type: "session_start",
      at: NOON,
      authorUid: "u1",
      data: { stage: "empathy" },
    });
    w.advance(10 * MINUTE);
    await collect(await w.send(replyProvider(), "m2"));
    expect(w.event("session_start-m2")).toBeUndefined();
    // Another member's first message starts THEIR session.
    await collect(await w.send(replyProvider(), "m3", { uid: "u2", name: "Noa" }));
    expect(w.event("session_start-m3")).toMatchObject({ authorUid: "u2" });

    w.advance(30 * MINUTE);
    await collect(await w.send(replyProvider(), "m4"));
    expect(w.event("session_start-m4")).toMatchObject({ authorUid: "u1" });
    expect(w.project().memberActivity).toEqual({ u1: NOON + 40 * MINUTE, u2: NOON + 10 * MINUTE });
  });

  it("shortcut_request, artifact_saved and transition_suggested come from applied tools", async () => {
    const w = teamWorld({
      evidence: { source: "interviews", recordedAt: 1 },
      questionsAnsweredInStage: 5,
    });
    await collect(
      await w.send(
        scriptedProvider([
          call("flag_shortcut_request", { kind: "ideas" }),
          call("update_artifact", { type: "persona", content: PERSONA }),
          text("מה עוד?"),
        ]),
        "m1",
        { text: OWN_TEXT },
      ),
    );
    expect(w.event("shortcut_request-m1")).toEqual({
      type: "shortcut_request",
      at: NOON + 1, // the reply is saved just after the student message
      authorUid: "u1",
      data: { kind: "ideas", stage: "empathy" },
    });
    expect(w.event("artifact_saved-m1_r")).toMatchObject({
      authorUid: "u1",
      data: { type: "persona", version: 1 },
    });

    // The persona saved BEFORE this turn allows the suggestion now.
    await collect(
      await w.send(
        scriptedProvider([
          call("update_artifact", { type: "persona", content: `${PERSONA} (2)` }),
          call("suggest_stage_transition", { to: "define", reason: "מוכנים" }),
          text("לעבור?"),
        ]),
        "m2",
        { text: OWN_TEXT },
      ),
    );
    expect(w.event("artifact_saved-m2_r")).toMatchObject({ data: { version: 2 } });
    expect(w.event("transition_suggested-m2_r")).toEqual({
      type: "transition_suggested",
      at: NOON + 1,
      authorUid: null,
      data: { to: "define" },
    });
  });

  it("a failed reply writes no tool events", async () => {
    const w = teamWorld();
    // The stream breaks after the tool call: no reply is saved, nothing is applied.
    const failing: ModelProvider = {
      name: "failing",
      async *stream() {
        yield call("flag_shortcut_request", { kind: "persona" });
        throw new ModelError("model_unavailable", false, "broken stream");
      },
    };
    const events = await collect(await w.send(failing, "m1", { text: "תכתוב לי פרסונה" }));
    expect(events.at(-1)).toEqual({ type: "error", code: "model_unavailable" });
    expect(w.event("shortcut_request-m1")).toBeUndefined();
  });
});

describe("author labels in the model history", () => {
  const msg = (id: string, fields: Partial<Message>): Message => ({
    id,
    role: "student",
    text: "x",
    createdAt: 1,
    status: "complete",
    ...fields,
  });

  it("labels student messages with the author's first name, companion text unchanged", () => {
    const history = toModelHistory(
      [
        msg("a", { text: "ראיינו", authorName: "Noa Levi", createdAt: 1 }),
        msg("a_r", { role: "companion", text: "את מי?", createdAt: 2 }),
        msg("b", { text: "שתי סטודנטיות", createdAt: 3 }),
      ],
      msg("c", { text: "וגם מרצה", authorName: "  Dana Cohen ", createdAt: 4 }),
    );
    expect(history).toEqual([
      { role: "user", text: "[Noa]: ראיינו" },
      { role: "model", text: "את מי?" },
      { role: "user", text: "[Student]: שתי סטודנטיות\n\n[Dana]: וגם מרצה" },
    ]);
    expect(authorLabel("[x] ")).toBe("x");
    expect(authorLabel("")).toBe("Student");
  });

  it("the model receives the labels for history and the current message", async () => {
    const w = teamWorld(
      {},
      {},
      {
        [paths.message(ref, "h1")]: {
          role: "student",
          text: "ראיינו",
          createdAt: 5,
          status: "complete",
          counted: true,
          authorUid: "u2",
          authorName: "Noa Levi",
        },
        [paths.message(ref, "h1_r")]: {
          role: "companion",
          text: "את מי?",
          createdAt: 6,
          status: "complete",
        },
      },
    );
    const provider = scriptedProvider([text("ומה הם אמרו?")]);
    await collect(await w.send(provider, "m1", { text: "שלוש סטודנטיות" }));
    expect(provider.requests[0].history).toEqual([
      { role: "user", text: "[Noa]: ראיינו" },
      { role: "model", text: "את מי?" },
      { role: "user", text: "[Dana]: שלוש סטודנטיות" },
    ]);
    // The current text alone stays raw (the tool guards read the students' own words).
    expect(provider.requests[0].currentText).toBe("שלוש סטודנטיות");
    expect(w.message("m1")).toMatchObject({ authorUid: "u1", authorName: "Dana Cohen" });
  });
});
