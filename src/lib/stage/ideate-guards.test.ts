import { describe, expect, it } from "vitest";
import type { IdeaItem } from "@/lib/types";
import {
  checkCompanionIdea,
  checkIdeaText,
  enoughIdeas,
  matchTeamIdea,
  nextIdeaId,
} from "./ideate-guards";

const idea = (id: string, author: IdeaItem["author"], text = `רעיון מספר ${id}`): IdeaItem => ({
  id,
  text,
  author,
  createdAt: 1,
});
const board = (team: number, companion: number) => ({
  updatedAt: 1,
  version: 1,
  items: [
    ...Array.from({ length: team }, (_, i) => idea(`i${i + 1}`, "team")),
    ...Array.from({ length: companion }, (_, i) => idea(`i${team + i + 1}`, "companion")),
  ],
});

describe("matchTeamIdea", () => {
  const messages = [
    {
      text: "אולי לוח מודעות דיגיטלי בכניסה לספרייה שמראה איפה יש מקום פנוי",
      authorName: "Dana Levi",
    },
    { text: "כן", authorName: "Omer" },
    { text: "ועוד רעיון: אפליקציה שמזמינה חדר לימוד לקבוצה מראש", authorName: "Noa" },
  ];

  it("finds the idea in the team's words, tolerating small rewording", () => {
    expect(matchTeamIdea("אפליקציה שמזמינה חדר לימוד לקבוצה מראש", messages)).toEqual({
      authorName: "Noa",
      inCurrentMessage: true,
    });
    expect(matchTeamIdea("לוח מודעות דיגיטלי בכניסה לספרייה עם מקומות פנויים", messages)).toEqual({
      authorName: "Dana",
      inCurrentMessage: false,
    });
  });

  it("rejects an idea the team never wrote (the companion's own idea marked as team)", () => {
    expect(matchTeamIdea("רובוט שמביא קפה לסטודנטים בספרייה", messages)).toBeNull();
  });

  it("rejects 'give me ideas', pasted lists and messages older than the last 3", () => {
    expect(matchTeamIdea("רעיונות לאפליקציה", [{ text: "תן לנו רעיונות לאפליקציה" }])).toBeNull();
    const pasted = "1. אפליקציה להזמנת חדרים\n2. לוח מודעות\n3. רובוט";
    expect(matchTeamIdea("אפליקציה להזמנת חדרים", [{ text: pasted }])).toBeNull();
    const old = [
      { text: "אפליקציה להזמנת חדרים מראש" },
      { text: "כן" },
      { text: "לא" },
      { text: "אולי" },
    ];
    expect(matchTeamIdea("אפליקציה להזמנת חדרים מראש", old)).toBeNull();
  });
});

describe("idea rules", () => {
  it("needs 2+ words, no duplicates, a bounded board", () => {
    const items = [idea("i1", "team", "אפליקציה להזמנת חדרים")];
    expect(checkIdeaText("רובוט", items)).toMatch(/words/);
    expect(checkIdeaText("אפליקציה להזמנת החדרים", items)).toBe("duplicate idea");
    expect(checkIdeaText("לוח מודעות דיגיטלי", items)).toBeNull();
    expect(checkIdeaText("לוח מודעות דיגיטלי", board(40, 0).items)).toMatch(/full/);
  });

  it("companion ideas: only after a team idea in this turn, max 2", () => {
    expect(checkCompanionIdea({ teamIdeasFromCurrentMessage: 0, companionIdeas: 0 })).toMatch(
      /after the team/,
    );
    expect(checkCompanionIdea({ teamIdeasFromCurrentMessage: 1, companionIdeas: 0 })).toBeNull();
    expect(checkCompanionIdea({ teamIdeasFromCurrentMessage: 1, companionIdeas: 1 })).toBeNull();
    expect(checkCompanionIdea({ teamIdeasFromCurrentMessage: 3, companionIdeas: 2 })).toMatch(
      /max 2/,
    );
  });

  it("ids are stable and increasing", () => {
    expect(nextIdeaId([])).toBe("i1");
    expect(nextIdeaId([idea("i1", "team"), idea("i7", "team"), idea("x", "team")])).toBe("i8");
  });

  it("enough ideas: 8+ with at least half by the team", () => {
    expect(enoughIdeas(undefined)).toBe(false);
    expect(enoughIdeas(board(4, 4))).toBe(true);
    expect(enoughIdeas(board(3, 5))).toBe(false);
    expect(enoughIdeas(board(7, 0))).toBe(false);
  });
});
