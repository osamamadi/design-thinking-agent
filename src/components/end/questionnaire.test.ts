// The questionnaire card shows the items and the answer words exactly as the definition gives
// them, adds no answer words of its own, and is not shown at all when unavailable.
// Rendered to static HTML: no DOM needed.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { end } from "@/i18n/end.he";
import type { QuestionnaireDefinition, UseQuestionnaireResult } from "@/lib/types";
import { QuestionnaireCard } from "./QuestionnaireCard";

const definition: QuestionnaireDefinition = {
  source: "test",
  verified: true,
  answerLabels: { agree: "Strongly-Agree-Token", disagree: "Strongly-Disagree-Token" },
  items: [
    { id: "a", text: "I   kept   my own   words & thought <first>." },
    { id: "b", text: "שאלה בעברית עם English בתוכה." },
  ],
};

const state = (patch: Partial<UseQuestionnaireResult> = {}): UseQuestionnaireResult => ({
  status: "ready",
  available: true,
  answers: {},
  submittedAt: null,
  submit: async () => ({ ok: true }),
  refresh: () => {},
  ...patch,
});

const render = (s: UseQuestionnaireResult, d: QuestionnaireDefinition | null = definition) =>
  renderToStaticMarkup(createElement(QuestionnaireCard, { definition: d, state: s }));

describe("QuestionnaireCard", () => {
  it("renders every item and both answer words verbatim, once per item", () => {
    const html = render(state());
    // React escapes & and <, nothing else changes (spaces kept).
    expect(html).toContain("I   kept   my own   words &amp; thought &lt;first&gt;.");
    expect(html).toContain("שאלה בעברית עם English בתוכה.");
    expect(html.split("Strongly-Agree-Token").length - 1).toBe(2);
    expect(html.split("Strongly-Disagree-Token").length - 1).toBe(2);
    expect(html).toContain('dir="auto"');
  });

  it("is voluntary: submit and skip are both there, and submit waits for one answer", () => {
    const html = render(state());
    expect(html).toContain(end.q.submit);
    expect(html).toContain(end.q.skip);
    expect(html).toMatch(/<button type="submit" disabled=""/);
  });

  it("is not shown when unavailable or without a definition", () => {
    expect(render(state({ available: false }))).toBe("");
    expect(render(state(), null)).toBe("");
  });

  it("shows the saved state with a way to change the answers", () => {
    const html = render(state({ answers: { a: "agree" }, submittedAt: 1 }));
    expect(html).toContain(end.q.savedTitle);
    expect(html).toContain(end.q.change);
  });

  it("marks an unverified (placeholder) definition", () => {
    expect(render(state(), { ...definition, verified: false })).toContain(end.q.sample);
  });
});
