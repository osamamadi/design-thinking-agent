import { describe, expect, it } from "vitest";
import type { IdeaItem, IdeaRating } from "@/lib/types";
import {
  checkChosenIdea,
  checkRating,
  convergentDone,
  upsertRating,
  type RatingLevels,
} from "./convergent-guards";
import { containsLevelWord, levelOf, statedLevelsIn, statedRatingsIn } from "./levels";

const ideas: IdeaItem[] = [
  { id: "i1", text: "אפליקציה שמזמינה חדר לימוד מראש", author: "team", createdAt: 1 },
  { id: "i2", text: "לוח מודעות דיגיטלי בכניסה לספרייה", author: "team", createdAt: 1 },
  { id: "i3", text: "רובוט שמביא קפה", author: "companion", createdAt: 1 },
];
const artifacts = { ideas: { items: ideas, updatedAt: 1, version: 1 } };
const msgs = (...texts: string[]) => texts.map((text) => ({ text }));

const FULL =
  "לגבי האפליקציה שמזמינה חדר לימוד: רצויות גבוהה, ישימות בינונית, כדאיות גבוהה מאוד, חדשנות נמוכה ומורכבות בינונית";
const LEVELS: RatingLevels = {
  desirability: "high",
  feasibility: "medium",
  viability: "high",
  innovation: "low",
  complexity: "medium",
};

describe("level words", () => {
  it.each([
    ["גבוה", "high"],
    ["והגבוהה", "high"],
    ["בינונית", "medium"],
    ["נמוכה", "low"],
    ["high", "high"],
    ["moderate", "medium"],
    ["منخفضة", "low"],
    ["عالية", "high"],
    ["שולחן", null],
  ])("%s -> %s", (word, level) => expect(levelOf(word)).toBe(level));

  it("pairs criteria with levels in Hebrew, English and Arabic", () => {
    expect(statedLevelsIn(FULL)).toEqual(LEVELS);
    expect(statedLevelsIn("high feasibility, low complexity")).toEqual({
      feasibility: "high",
      complexity: "low",
    });
    expect(statedLevelsIn("الجدوى عالية")).toEqual({ viability: "high" });
  });

  it("'very high' is high; ranges and negations are ambiguous", () => {
    expect(statedLevelsIn("ישימות גבוהה מאוד")).toEqual({ feasibility: "high" });
    expect(statedLevelsIn("ישימות בינונית-נמוכה")).toEqual({ feasibility: "ambiguous" });
    expect(statedLevelsIn("feasibility low to medium")).toEqual({ feasibility: "ambiguous" });
    expect(statedLevelsIn("הישימות לא גבוהה")).toEqual({ feasibility: "ambiguous" });
  });

  it("assigns each sentence to the idea it names", () => {
    const text = "רעיון 2: ישימות גבוהה. ומורכבות נמוכה. i1 - ישימות נמוכה";
    const stated = statedRatingsIn(text, ideas);
    expect(stated.get("i2")).toEqual({ feasibility: "high", complexity: "low" });
    expect(stated.get("i1")).toEqual({ feasibility: "low" });
  });

  it("knows when a message has no level at all", () => {
    expect(containsLevelWord("איזה רעיון הכי טוב?")).toBe(false);
    expect(containsLevelWord(FULL)).toBe(true);
  });
});

describe("checkRating", () => {
  it("accepts exactly what the team said", () => {
    expect(checkRating("i1", LEVELS, msgs(FULL), artifacts)).toEqual({
      ok: true,
      rating: { ideaId: "i1", ...LEVELS, ratedBy: "team" },
    });
  });

  it("the companion never rates first ('which idea is best?')", () => {
    const check = checkRating("i1", LEVELS, msgs("איזה רעיון הכי טוב לדעתך?"), artifacts);
    expect(check).toMatchObject({ ok: false, reason: expect.stringMatching(/never rates first/) });
  });

  it("rejects an upgraded level, a missing criterion, an ambiguous level, an unknown idea", () => {
    const upgraded = { ...LEVELS, feasibility: "high" as const };
    expect(checkRating("i1", upgraded, msgs(FULL), artifacts).ok).toBe(false);
    const partial = "האפליקציה שמזמינה חדר לימוד: רצויות גבוהה וישימות בינונית";
    expect(checkRating("i1", LEVELS, msgs(partial), artifacts)).toMatchObject({
      ok: false,
      reason: "the team did not rate viability",
    });
    const ambiguous = FULL.replace("ישימות בינונית", "ישימות בינונית-נמוכה");
    expect(checkRating("i1", LEVELS, msgs(ambiguous), artifacts)).toMatchObject({
      ok: false,
      reason: "ambiguous feasibility level",
    });
    expect(checkRating("i9", LEVELS, msgs(FULL), artifacts)).toMatchObject({ ok: false });
  });

  it("rejects a rating for an idea the team did not rate (it rated another one)", () => {
    expect(checkRating("i2", LEVELS, msgs(FULL), artifacts)).toMatchObject({
      ok: false,
      reason: "the team did not rate this idea in its own words",
    });
  });

  it("combines criteria from the last 3 messages and keeps saved levels", () => {
    const a = "האפליקציה שמזמינה חדר לימוד: רצויות גבוהה וישימות בינונית";
    const b = "והאפליקציה שמזמינה חדר: כדאיות גבוהה, חדשנות נמוכה, מורכבות בינונית";
    expect(checkRating("i1", LEVELS, msgs(a, b), artifacts).ok).toBe(true);
    const saved: IdeaRating = { ideaId: "i1", ...LEVELS, ratedBy: "team" };
    const withSaved = { ...artifacts, ratings: { items: [saved], updatedAt: 1, version: 1 } };
    const change = "רעיון 1: מורכבות גבוהה";
    expect(
      checkRating("i1", { ...LEVELS, complexity: "high" }, msgs(change), withSaved),
    ).toMatchObject({ ok: true, rating: { complexity: "high", desirability: "high" } });
  });

  it("upserts one rating per idea", () => {
    const r1: IdeaRating = { ideaId: "i1", ...LEVELS, ratedBy: "team" };
    const r2: IdeaRating = { ...r1, ideaId: "i2" };
    expect(upsertRating([r1, r2], { ...r1, innovation: "high" })).toEqual([
      { ...r1, innovation: "high" },
      r2,
    ]);
  });
});

describe("checkChosenIdea", () => {
  const WHY =
    "בחרנו באפליקציה כי הסטודנטים שראיינו אמרו שהכי מתסכל אותם לחפש חדר פנוי בערב, והיא ישימה עם הכלים שיש לנו כבר בקורס";

  it("accepts the team's own justification of 20+ words", () => {
    expect(checkChosenIdea("i1", WHY, msgs(WHY), ideas)).toBeNull();
  });

  it("rejects a too short justification, invented text, pasted text and unknown ideas", () => {
    const short = "בחרנו באפליקציה כי היא הכי טובה ומתאימה לנו";
    expect(checkChosenIdea("i1", short, msgs(short), ideas)).toBe("justification too short");
    const invented =
      "האפליקציה עדיפה כי היא חדשנית מאוד ותייצר הכנסות גבוהות מפרסומות ומשותפים עסקיים רבים בעתיד הקרוב";
    expect(checkChosenIdea("i1", invented, msgs(WHY), ideas)).toMatch(/not from a student/);
    expect(
      checkChosenIdea("i1", WHY, msgs(`שלב 4 – בחירה. מטרת השלב: ${WHY}`), ideas),
    ).not.toBeNull();
    expect(checkChosenIdea("i9", WHY, msgs(WHY), ideas)).toBe("unknown idea");
  });

  it("convergent done: 3 ratings and a justified choice", () => {
    const r: IdeaRating = { ideaId: "i1", ...LEVELS, ratedBy: "team" };
    const ratings = {
      items: [r, { ...r, ideaId: "i2" }, { ...r, ideaId: "i3" }],
      updatedAt: 1,
      version: 1,
    };
    const chosenIdea = { ideaId: "i1", justification: WHY, updatedAt: 1, version: 1 };
    expect(convergentDone({ ratings, chosenIdea })).toBe(true);
    expect(convergentDone({ ratings })).toBe(false);
    expect(convergentDone({ ratings: { ...ratings, items: [r] }, chosenIdea })).toBe(false);
  });
});
