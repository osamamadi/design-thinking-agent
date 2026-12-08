import { describe, expect, it } from "vitest";
import type { Artifacts } from "@/lib/types";
import { applyToolCalls } from "./apply";
import {
  ctx,
  DECISION_ARGS,
  DECISION_MSG,
  FEEDBACK,
  FEEDBACK_MSG,
  QUESTION,
  QUESTION_MSG,
  SAVED_PLAN,
  savedWireframes,
  toolState,
  update,
  VAGUE_MSG,
} from "./prototype-fixtures";

const base: Artifacts = { prototypePlan: SAVED_PLAN, wireframes: savedWireframes(1) };
const question = (q = QUESTION, stakeholder?: string) =>
  update({ type: "test_question", question: q, ...(stakeholder ? { stakeholder } : {}) });
const feedback = (text = FEEDBACK, stakeholder = "רכזת המלגות", kind = "quote") =>
  update({ type: "test_feedback", stakeholder, feedback: text, kind });

describe("update_artifact(test_question)", () => {
  it("saves the team's own question with its author and a stakeholder the team named", () => {
    const { effects, ignored } = applyToolCalls(
      toolState("test", base),
      [question(QUESTION, "הרכזת")],
      5,
      ctx(QUESTION_MSG),
    );
    expect(ignored).toEqual([]);
    expect(effects.testQuestions).toEqual({
      items: [
        { id: "q1", question: QUESTION, stakeholder: "הרכזת", authorName: "Dana", createdAt: 5 },
      ],
      updatedAt: 5,
      version: 1,
    });
  });

  it("drops a stakeholder the team did not name, refuses a model question and a duplicate", () => {
    const named = applyToolCalls(
      toolState("test", base),
      [question(QUESTION, "מנהל הספרייה")],
      5,
      ctx(QUESTION_MSG),
    );
    expect(named.effects.testQuestions?.items[0].stakeholder).toBeUndefined();
    const invented = "מה הייתם משנים במסך ההזמנה אם הייתם מעצבים אותו?";
    expect(
      applyToolCalls(toolState("test", base), [question(invented)], 5, ctx(QUESTION_MSG)).ignored[0]
        .reason,
    ).toBe("the question is not in the team's last 3 messages");
    const saved = named.effects;
    expect(
      applyToolCalls(toolState("test", { ...base, ...saved }), [question()], 6, ctx(QUESTION_MSG))
        .ignored[0].reason,
    ).toBe("duplicate question");
  });

  it("is a Test-stage type only", () => {
    expect(
      applyToolCalls(toolState("prototype", base), [question()], 5, ctx(QUESTION_MSG)).effects,
    ).toEqual({});
  });
});

describe("update_artifact(test_feedback)", () => {
  it("saves concrete feedback without a warning", () => {
    const { effects, ignored } = applyToolCalls(
      toolState("test", base),
      [feedback()],
      5,
      ctx(FEEDBACK_MSG),
    );
    expect(ignored).toEqual([]);
    expect(effects.testFeedback?.items).toEqual([
      {
        id: "f1",
        stakeholder: "רכזת המלגות",
        feedback: FEEDBACK,
        kind: "quote",
        authorName: "Dana",
        createdAt: 5,
      },
    ]);
  });

  it("saves vague feedback WITH the warning (a soft warning, never a rejection)", () => {
    const { effects, ignored } = applyToolCalls(
      toolState("test", base),
      [feedback("היה בסדר")],
      5,
      ctx(VAGUE_MSG),
    );
    expect(ignored).toEqual([]);
    expect(effects.testFeedback?.items[0]).toMatchObject({
      feedback: "היה בסדר",
      warning: "vague",
    });
  });

  it("never saves feedback the team did not bring (the companion never invents it)", () => {
    const invented = "הרכזת אמרה שהמסך ברור מאוד ושהיא תשתמש בו כל ערב בשבוע הבא";
    expect(
      applyToolCalls(toolState("test", base), [feedback(invented)], 5, ctx("תגידו לנו מה היא אמרה"))
        .effects,
    ).toEqual({});
  });

  it("refuses a saved simulated reaction pasted back as feedback", () => {
    const withSimulation: Artifacts = {
      ...base,
      simulations: {
        items: [
          {
            id: "s1",
            stakeholder: "רכזת המלגות",
            designDecision: "בחירת השעה",
            reaction: FEEDBACK,
            checkQuestion: "מה אתם מחפשים קודם?",
            wireframeId: "w1",
            createdAt: 1,
          },
        ],
        updatedAt: 1,
        version: 1,
      },
    };
    const outcome = applyToolCalls(
      toolState("test", withSimulation),
      [feedback()],
      5,
      ctx(FEEDBACK_MSG),
    );
    expect(outcome.effects).toEqual({});
    expect(outcome.ignored[0].reason).toBe(
      "the feedback repeats a saved simulated reaction, not a real person's words (s1)",
    );
  });

  it("refuses an unknown stakeholder, a missing kind, duplicates and more than 30 items", () => {
    expect(
      applyToolCalls(
        toolState("test", base),
        [feedback(FEEDBACK, "שר החינוך")],
        5,
        ctx(FEEDBACK_MSG),
      ).ignored[0].reason,
    ).toBe("the stakeholder is not one the team named");
    expect(
      applyToolCalls(
        toolState("test", base),
        [feedback(FEEDBACK, "רכזת המלגות", "guess")],
        5,
        ctx(FEEDBACK_MSG),
      ).ignored[0].reason,
    ).toBe("unknown feedback kind");
    const once = applyToolCalls(toolState("test", base), [feedback()], 5, ctx(FEEDBACK_MSG));
    expect(
      applyToolCalls(
        toolState("test", { ...base, ...once.effects }),
        [feedback()],
        6,
        ctx(FEEDBACK_MSG),
      ).ignored[0].reason,
    ).toBe("duplicate feedback");
    const full: Artifacts = {
      ...base,
      testFeedback: {
        items: Array.from({ length: 30 }, (_, i) => ({
          id: `f${i + 1}`,
          stakeholder: "x",
          feedback: `משוב מספר ${i + 1}`,
          kind: "quote" as const,
          createdAt: 1,
        })),
        updatedAt: 1,
        version: 1,
      },
    };
    expect(
      applyToolCalls(toolState("test", full), [feedback()], 5, ctx(FEEDBACK_MSG)).ignored[0].reason,
    ).toBe("limit: at most 30 feedback items");
  });
});

describe("update_artifact(change_decision)", () => {
  const withFeedback = () =>
    applyToolCalls(toolState("test", base), [feedback()], 5, ctx(FEEDBACK_MSG)).effects;

  it("saves the team's decision on saved feedback (also feedback saved earlier in the same turn)", () => {
    const saved = applyToolCalls(
      toolState("test", { ...base, ...withFeedback() }),
      [update(DECISION_ARGS)],
      9,
      ctx(DECISION_MSG),
    );
    expect(saved.ignored).toEqual([]);
    expect(saved.effects.changeDecisions?.items).toEqual([
      {
        id: "d1",
        feedbackId: "f1",
        change: DECISION_ARGS.change,
        decision: "accepted",
        reason: DECISION_ARGS.reason,
        authorName: "Dana",
        createdAt: 9,
      },
    ]);
    const sameTurn = applyToolCalls(
      toolState("test", base),
      [update(DECISION_ARGS), feedback()],
      9,
      ctx(FEEDBACK_MSG, DECISION_MSG),
    );
    expect(sameTurn.ignored).toEqual([]);
    expect(sameTurn.effects.changeDecisions?.items).toHaveLength(1);
  });

  it("refuses an unknown feedback id and a reason the team did not give", () => {
    expect(
      applyToolCalls(toolState("test", base), [update(DECISION_ARGS)], 9, ctx(DECISION_MSG))
        .ignored[0].reason,
    ).toBe("unknown feedback id");
    const reason = { ...DECISION_ARGS, reason: "כך ממליצים מומחי חוויית משתמש בכל המחקרים" };
    expect(
      applyToolCalls(
        toolState("test", { ...base, ...withFeedback() }),
        [update(reason)],
        9,
        ctx(DECISION_MSG),
      ).ignored[0].reason,
    ).toBe("the reason is not in the team's recent messages");
    expect(
      applyToolCalls(
        toolState("test", { ...base, ...withFeedback() }),
        [update({ ...DECISION_ARGS, decision: "maybe" })],
        9,
        ctx(DECISION_MSG),
      ).ignored[0].reason,
    ).toBe("unknown decision");
  });
});
