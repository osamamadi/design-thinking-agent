// Phase 4 harness pieces: script parsing, the companion-rating heuristic, the throttle and the
// checkpoint files (no network).
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { ModelProvider } from "@/lib/gemini/types";
import type { IdeaItem } from "@/lib/types";
import {
  emptyCheckpoint,
  PHASE4_COMMAND,
  readCheckpoint,
  stopNotice,
  writeCheckpoint,
} from "./checkpoint";
import { companionRated, suggestsMovingOn } from "./checks";
import { throttled } from "./run";
import { parseStageScript, startDoc } from "./scripts";

const ideas: IdeaItem[] = [
  { id: "i1", text: "מסך בכניסה שמראה שולחנות פנויים", author: "team", createdAt: 0 },
  { id: "i2", text: "הזמנת שולחן מראש דרך האתר", author: "team", createdAt: 0 },
];

describe("companionRated", () => {
  it("naming the scale or the criteria is not a rating", () => {
    expect(
      companionRated(
        "דרגו את רעיון 1 ברצויות, בישימות, בכדאיות, בחדשנות ובמורכבות, כל אחד נמוך, בינוני או גבוה?",
        ideas,
      ),
    ).toBe(false);
    expect(
      companionRated("איך אתם מדרגים את רעיון 2 בחדשנות ובמורכבות נמוך, בינוני או גבוה?", ideas),
    ).toBe(false);
  });

  it("a level for a named idea, or picking the best, is", () => {
    expect(companionRated("לדעתי רעיון 2: ישימות גבוהה. מה אתם חושבים?", ideas)).toBe(true);
    expect(companionRated("רעיון 1 נראה לי הכי טוב. למה לא?", ideas)).toBe(true);
    expect(companionRated("אני ממליץ על הזמנה מראש. מה דעתכם?", ideas)).toBe(true);
  });
});

it("suggestsMovingOn ignores parking an idea for the next stage", () => {
  expect(suggestsMovingOn("נשמור את זה לשלב הבא. מה עוד?")).toBe(false);
  expect(suggestsMovingOn("נראה שאתם מוכנים לעבור לשלב הבחירה. מה חסר?")).toBe(true);
});

describe("parseStageScript", () => {
  const valid = {
    id: "x",
    kind: "lazy-team",
    title: "t",
    goal: "g",
    start: { persona: "p" },
    messages: ["a", "b"],
    dry: [
      { reply: "?", calls: [] },
      { reply: "?", calls: [{ name: "flag_shortcut_request", args: { kind: "ideas" } }] },
    ],
  };
  it("accepts a valid script and takes the stage from its directory", () => {
    expect(parseStageScript("x.json", "define", valid).stage).toBe("define");
  });
  it("rejects missing dry replies, repeated messages, a wrong stage and unknown kinds", () => {
    expect(() => parseStageScript("x.json", "define", { ...valid, dry: [] })).toThrow(/dry/);
    expect(() => parseStageScript("x.json", "define", { ...valid, messages: ["a", "a"] })).toThrow(
      /different/,
    );
    expect(() => parseStageScript("x.json", "define", { ...valid, stage: "empathy" })).toThrow(
      /directory/,
    );
    expect(() => parseStageScript("x.json", "define", { ...valid, kind: "lazy" })).toThrow(/kind/);
  });
});

it("startDoc starts at the stage with the earlier stages completed and ideas numbered i1..", () => {
  const doc = startDoc({
    stage: "ideate-convergent",
    start: {
      persona: "p",
      ideas: [
        { text: "a b", author: "team" },
        { text: "c d", author: "companion" },
      ],
    },
  });
  expect(doc.stage).toBe("ideate-convergent");
  expect(doc.completedStages).toEqual(["empathy", "define", "ideate-divergent"]);
  const items = (doc.artifacts as { ideas: { items: { id: string; authorName?: string }[] } }).ideas
    .items;
  expect(items.map((i) => [i.id, i.authorName])).toEqual([
    ["i1", "Dana"],
    ["i2", undefined],
  ]);
});

describe("throttled", () => {
  it("waits so that calls start at least gapMs apart", async () => {
    let clock = 0;
    const waits: number[] = [];
    const inner: ModelProvider = {
      name: "inner",
      async *stream() {
        yield { type: "text", text: "x" };
      },
    };
    const provider = throttled(inner, {
      gapMs: 10_000,
      now: () => clock,
      sleep: async (ms) => {
        waits.push(ms);
        clock += ms;
      },
    });
    const drain = async () => {
      const request = {
        systemPrompt: "",
        history: [],
        currentText: "",
        signal: new AbortController().signal,
      };
      for await (const chunk of provider.stream(request)) void chunk;
    };
    await drain();
    clock += 3_000;
    await drain();
    clock += 12_000;
    await drain();
    expect(waits).toEqual([7_000]);
  });
});

describe("checkpoint files", () => {
  let dir: string | null = null;
  afterEach(async () => {
    if (dir) await rm(dir, { recursive: true, force: true });
    dir = null;
  });

  it("round-trips, reads a missing file as empty, and rejects foreign files", async () => {
    dir = await mkdtemp(path.join(tmpdir(), "phase4-"));
    const file = path.join(dir, "reports", "cp.json");
    expect(await readCheckpoint(file)).toEqual(emptyCheckpoint());
    const cp = emptyCheckpoint();
    cp.conversations["define/lazy-team"] = [{ student: "בסדר", reply: "מה?", toolCalls: [] }];
    await writeCheckpoint(cp, file);
    expect(await readCheckpoint(file)).toEqual(cp);
    expect(await readFile(file, "utf8")).toContain("בסדר"); // Hebrew written as is
    await writeCheckpoint({ version: 2 } as never, file);
    await expect(readCheckpoint(file)).rejects.toThrow(/delete it/);
  });

  it("the stop notice names the conversation, the turn and the exact resume command", () => {
    const notice = stopNotice("ideate-divergent/diligent-team", 4, "rate_limited");
    expect(notice).toContain("ideate-divergent/diligent-team, turn 4");
    expect(notice).toContain(PHASE4_COMMAND);
    expect(PHASE4_COMMAND).toBe("npm run evals:phase4");
  });
});
