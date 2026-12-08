// The questionnaire card shows the items (English original, Hebrew under it) and the answer words
// exactly as the definition gives them, grouped by section, and is not shown at all when
// unavailable. Rendered to static HTML: no DOM needed.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { end } from "@/i18n/end.he";
import type { QuestionnaireDefinition, UseQuestionnaireResult } from "@/lib/types";
import { QuestionnaireCard } from "./QuestionnaireCard";
import { groupBySection } from "./QuestionItem";

const definition: QuestionnaireDefinition = {
  source: "test",
  verified: true,
  answerLabels: { agree: "Strongly-Agree-Token", disagree: "Strongly-Disagree-Token" },
  items: [
    {
      id: "a",
      section: "The Empathy Phase",
      text: "I   kept   my own   words & thought <first>.",
      he: "שמרתי על המילים שלי.",
    },
    { id: "b", section: "The Empathy Phase", text: "Second English item.", he: "פריט שני בעברית." },
    { id: "c", section: "Unknown-Section-Token", text: "Third English item.", he: "פריט שלישי." },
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

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("QuestionnaireCard", () => {
  it("renders every item verbatim: English (ltr, en) first, the Hebrew directly under it", () => {
    const html = render(state());
    // React escapes & and <, nothing else changes (spaces kept).
    const english = "I   kept   my own   words &amp; thought &lt;first&gt;.";
    expect(html).toContain(`<span dir="ltr" lang="en" class="block text-start text-base`);
    expect(html).toContain(english);
    for (const item of definition.items) {
      expect(count(html, item.he)).toBe(1);
      const en = html.indexOf(item.text.includes("&") ? english : item.text);
      const he = html.indexOf(item.he);
      expect(en).toBeGreaterThan(-1);
      expect(he).toBeGreaterThan(en);
    }
    // Item b's English comes after item a's Hebrew: each pair stays together.
    expect(html.indexOf("Second English item.")).toBeGreaterThan(html.indexOf(definition.items[0].he));
    expect(html).toMatch(/<span dir="rtl" lang="he"[^>]*>שמרתי על המילים שלי\.<\/span>/);
  });

  it("shows both answer words verbatim once per item, with the Hebrew beside them", () => {
    const html = render(state());
    expect(count(html, "Strongly-Agree-Token")).toBe(3);
    expect(count(html, "Strongly-Disagree-Token")).toBe(3);
    expect(count(html, `(${end.q.answerHe.agree})`)).toBe(3);
    expect(count(html, `(${end.q.answerHe.disagree})`)).toBe(3);
  });

  it("groups by section: English heading, Hebrew heading when known, English only otherwise", () => {
    const html = render(state());
    expect(count(html, "<h3")).toBe(2);
    expect(html).toContain(">The Empathy Phase</span>");
    expect(html).toContain(end.q.sections["The Empathy Phase"]);
    expect(html).toContain(">Unknown-Section-Token</span>");
    expect(html.indexOf(">The Empathy Phase<")).toBeLessThan(html.indexOf("Second English item."));
    expect(html.indexOf("Second English item.")).toBeLessThan(html.indexOf(">Unknown-Section-Token<"));
    expect(groupBySection(definition.items).map((g) => [g.section, g.items.map((i) => i.number)])).toEqual([
      ["The Empathy Phase", [1, 2]],
      ["Unknown-Section-Token", [3]],
    ]);
  });

  it("submit is disabled until every item is answered, and says how many are left; skip is there", () => {
    const fresh = render(state());
    expect(fresh).toContain(end.q.submit);
    expect(fresh).toContain(end.q.skip);
    expect(fresh).toMatch(/<button type="submit" disabled=""/);
    expect(fresh).toContain(end.q.remaining(3));
    // A partial set restored from an earlier (pre-rule) save is still not submittable.
    const partial = render(state({ answers: { a: "agree", b: "disagree" } }));
    expect(partial).toMatch(/<button type="submit" disabled=""/);
    expect(partial).toContain(end.q.remaining(1));
    const full = render(state({ answers: { a: "agree", b: "disagree", c: "agree" } }));
    expect(full).toMatch(/<button type="submit"(?! disabled)/);
    expect(full).toContain(end.q.allAnswered);
  });

  it("is not shown when unavailable or without a definition", () => {
    expect(render(state({ available: false }))).toBe("");
    expect(render(state(), null)).toBe("");
  });

  it("shows the saved state with a way to change the answers", () => {
    const html = render(state({ answers: { a: "agree", b: "agree", c: "disagree" }, submittedAt: 1 }));
    expect(html).toContain(end.q.savedTitle);
    expect(html).toContain(end.q.change);
  });

  it("marks an unverified (placeholder) definition", () => {
    expect(render(state(), { ...definition, verified: false })).toContain(end.q.sample);
  });
});
