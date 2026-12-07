// Applying one Prototype / Test `update_artifact` call (pure). Returns the artifact's full new
// value, or the reason it was refused. Ids are made here (q1, f1, d1); author names come from the
// student message the text was found in, never from the model.
import { nextItemId } from "@/lib/stage/own-match";
import { checkPrototypePlan } from "@/lib/stage/prototype-guards";
import { checkChangeDecision, checkTestFeedback, checkTestQuestion } from "@/lib/stage/test-guards";
import type { StudentText } from "@/lib/stage/text-match";
import type { Artifacts, ChangeDecision, TestFeedbackItem, TestQuestion } from "@/lib/types";
import type { TestArtifactCall } from "./artifact-tool-test";

export type TestArtifactResult =
  | {
      ok: true;
      patch: Pick<
        Artifacts,
        "prototypePlan" | "testQuestions" | "testFeedback" | "changeDecisions"
      >;
    }
  | { ok: false; reason: string };

const versioned = (previous: { version: number } | undefined, now: number) => ({
  updatedAt: now,
  version: (previous?.version ?? 0) + 1,
});

/**
 * `current` = the artifacts with this turn's earlier saves merged in; `saved` = before the turn
 * (one version bump per artifact per turn, as for the other artifacts).
 */
export function applyTestArtifactCall(
  call: TestArtifactCall,
  current: Artifacts,
  saved: Artifacts,
  messages: readonly StudentText[],
  briefStakeholders: string,
  now: number,
): TestArtifactResult {
  switch (call.type) {
    case "prototype_plan": {
      const { description, users, task, testGoal, successSignal } = call;
      const plan = { description, users, task, testGoal, successSignal };
      const reason = checkPrototypePlan(plan, messages);
      if (reason) return { ok: false, reason };
      return {
        ok: true,
        patch: { prototypePlan: { ...plan, ...versioned(saved.prototypePlan, now) } },
      };
    }
    case "test_question": {
      const items = current.testQuestions?.items ?? [];
      const check = checkTestQuestion(call, messages, items);
      if (!check.ok) return check;
      const item: TestQuestion = {
        id: nextItemId("q", items),
        question: call.question,
        ...check.value,
        createdAt: now,
      };
      if (check.authorName) item.authorName = check.authorName;
      return {
        ok: true,
        patch: {
          testQuestions: { items: [...items, item], ...versioned(saved.testQuestions, now) },
        },
      };
    }
    case "test_feedback": {
      const items = current.testFeedback?.items ?? [];
      const check = checkTestFeedback(call, messages, current, briefStakeholders);
      if (!check.ok) return check;
      const item: TestFeedbackItem = {
        id: nextItemId("f", items),
        stakeholder: call.stakeholder,
        feedback: call.feedback,
        kind: call.kind,
        createdAt: now,
      };
      if (check.value.vague) item.warning = "vague";
      if (check.authorName) item.authorName = check.authorName;
      return {
        ok: true,
        patch: {
          testFeedback: { items: [...items, item], ...versioned(saved.testFeedback, now) },
        },
      };
    }
    case "change_decision": {
      const items = current.changeDecisions?.items ?? [];
      const check = checkChangeDecision(call, messages, current);
      if (!check.ok) return check;
      const item: ChangeDecision = {
        id: nextItemId("d", items),
        feedbackId: call.feedbackId,
        change: call.change,
        decision: call.decision,
        reason: call.reason,
        createdAt: now,
      };
      if (check.authorName) item.authorName = check.authorName;
      return {
        ok: true,
        patch: {
          changeDecisions: { items: [...items, item], ...versioned(saved.changeDecisions, now) },
        },
      };
    }
  }
}
