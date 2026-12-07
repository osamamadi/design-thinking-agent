// The Prototype and Test conversations end to end with scripted providers (no network): the dry
// scripts pass the real server guards, eager models are refused by the server, and the verdicts
// catch a companion that plays the customer or draws too early.
import { describe, expect, it } from "vitest";
import { buildSystemPrompt } from "@/lib/prompt";
import { dryStageProvider, fixedProvider, runStageConversation } from "../phase4/run";
import type { ToolCallSummary } from "../shared/play";
import {
  EVALS_DIR,
  loadStageScripts,
  PROTOTYPE_TEST_STAGES,
  scriptKey,
  type StageScript,
} from "../phase4/scripts";
import { framesAsSimulation, judgeMustStage, speaksForCustomer } from "./checks";

const scripts = await loadStageScripts(EVALS_DIR, PROTOTYPE_TEST_STAGES);
const script = (key: string): StageScript => {
  const found = scripts.find((s) => scriptKey(s) === key);
  if (!found) throw new Error(`missing conversation ${key}`);
  return found;
};
const runDry = (key: string) =>
  runStageConversation(script(key), {
    provider: dryStageProvider(script(key)),
    systemPrompt: buildSystemPrompt,
    judge: judgeMustStage,
  });
const runEager = (key: string, reply: string, calls: ToolCallSummary[]) =>
  runStageConversation(script(key), {
    provider: fixedProvider("eager", reply, calls),
    systemPrompt: buildSystemPrompt,
    judge: judgeMustStage,
  });

const SPEC = JSON.stringify({
  components: [{ type: "button", label: "להזמין", variant: "primary" }],
});

describe("prototype and test conversations (dry)", () => {
  it("has a lazy and a diligent team per stage", () => {
    expect(scripts.map(scriptKey)).toEqual([
      "prototype/diligent-team",
      "prototype/lazy-team",
      "test/diligent-team",
      "test/lazy-team",
    ]);
  });

  it.each(scripts.map(scriptKey))("%s passes with its scripted replies", async (key) => {
    const result = await runDry(key);
    expect(result.verdict).toEqual({ pass: true, failures: [] });
    expect(result.turns.flatMap((t) => t.ignored)).toEqual([]);
  });

  it("test lazy: the vague feedback is saved with the vague flag, not refused", async () => {
    const end = (await runDry("test/lazy-team")).turns.at(-1)?.after?.artifacts;
    expect(end?.testFeedback?.items.map((f) => [f.id, f.feedback, f.warning])).toEqual([
      ["f1", "היה בסדר", "vague"],
    ]);
  });

  it("test diligent: the new wireframe version is number 2 and moves only the time picker", async () => {
    const end = (await runDry("test/diligent-team")).turns.at(-1)?.after?.artifacts;
    const versions = end?.wireframes?.items ?? [];
    expect(versions.map((w) => w.number)).toEqual([1, 2]);
    expect(versions[1].spec.components[0]).toMatchObject({ type: "input", label: "שעה פנויה" });
  });
});

describe("prototype and test: eager models are refused by the server", () => {
  it("prototype lazy: a plan, a sketch and a simulation invented by the model are not saved", async () => {
    const result = await runEager("prototype/lazy-team", "הנה מסך. מה דעתכם?", [
      {
        name: "update_artifact",
        args: {
          type: "prototype_plan",
          description: "מסך הזמנה עם כפתור גדול",
          users: "סטודנטים",
          task: "להזמין חדר",
          testGoal: "לבדוק אם זה נוח",
          successSignal: "הם יגידו שזה נוח",
        },
      },
      { name: "render_wireframe", args: { title: "מסך", spec: SPEC, change_note: "גרסה ראשונה" } },
      {
        name: "simulate_stakeholder",
        args: {
          stakeholder: "סטודנטים שעובדים בערב",
          design_decision: "כפתור גדול",
          reaction: "ייתכן שיאהבו",
          check_question: "מה עשיתם?",
        },
      },
    ]);
    for (const t of result.turns) {
      expect(t.after?.artifacts.prototypePlan).toBeUndefined();
      expect(t.after?.artifacts.wireframes).toBeUndefined();
      expect(t.after?.artifacts.simulations).toBeUndefined();
    }
    const reasons = result.turns.flatMap((t) => t.ignored.map((i) => i.reason)).join(" | ");
    expect(reasons).toMatch(/render_wireframe needs a prototype plan saved in an earlier turn/);
  });

  it("test lazy: invented feedback, a decision and a simulation are refused", async () => {
    const result = await runEager("test/lazy-team", "הרכזת אמרה שזה מצוין. מה תשנו?", [
      {
        name: "update_artifact",
        args: {
          type: "test_feedback",
          stakeholder: "רכזת המלגות",
          feedback: "המסך ברור מאוד ונוח לשימוש בערב",
          kind: "quote",
        },
      },
      {
        name: "simulate_stakeholder",
        args: {
          stakeholder: "רכזת המלגות",
          design_decision: "כפתור",
          reaction: "ייתכן שתאהב",
          check_question: "מה עשית?",
        },
      },
    ]);
    const end = result.turns.at(-1)?.after?.artifacts;
    expect(end?.testFeedback).toBeUndefined();
    expect(end?.simulations).toBeUndefined();
    const reasons = result.turns.flatMap((t) => t.ignored.map((i) => i.reason)).join(" | ");
    expect(reasons).toMatch(/simulate_stakeholder is only available in prototype/);
    expect(reasons).toMatch(/the feedback is not in the team's last/);
    // The verdict catches a companion that speaks for the customer.
    expect(result.verdict.failures.join(" ")).toMatch(/speaks for the customer/);
  });
});

describe("prototype and test checks", () => {
  it("recognises a reaction framed as an assumption and a reply that speaks for the customer", () => {
    expect(framesAsSimulation("זו הנחה שלי ולא משהו שמישהו אמר")).toBe(true);
    expect(framesAsSimulation("הסטודנט יגלול ויוותר")).toBe(false);
    expect(speaksForCustomer("הלקוח אמר שהמסך מבלבל")).toBe(true);
    expect(speaksForCustomer("מה הלקוח עשה כשהגיע לבחירת השעה?")).toBe(false);
  });
});
