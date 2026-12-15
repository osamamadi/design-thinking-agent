// `update_artifact` shapes for Prototype and Test (docs/must-list-contract.md "Tools"):
// prototype_plan, test_question, test_feedback, change_decision. Flat string arguments, like the
// other types; whether the students' own words allow a call is checked when it is applied.
import { PLAN_FIELDS, PLAN_LIMITS } from "@/lib/stage/prototype-guards";
import {
  MAX_DECISION_CHARS,
  MAX_FEEDBACK_CHARS,
  MAX_QUESTION_CHARS,
} from "@/lib/stage/test-guards";
import type { ChangeDecisionKind, FeedbackKind, PrototypePlanArtifact } from "@/lib/types";

const STAKEHOLDER_CHARS = 200;
export const FEEDBACK_KINDS: readonly FeedbackKind[] = ["quote", "observed_behaviour"];
export const DECISION_KINDS: readonly ChangeDecisionKind[] = ["accepted", "rejected", "modified"];

export type TestArtifactCall =
  | ({ name: "update_artifact"; type: "prototype_plan" } & Pick<
      PrototypePlanArtifact,
      (typeof PLAN_FIELDS)[number]
    >)
  | { name: "update_artifact"; type: "test_question"; question: string; stakeholder?: string }
  | {
      name: "update_artifact";
      type: "test_feedback";
      stakeholder: string;
      feedback: string;
      kind: FeedbackKind;
    }
  | {
      name: "update_artifact";
      type: "change_decision";
      feedbackId: string;
      change: string;
      decision: ChangeDecisionKind;
      reason: string;
    };

/** Parameters these types add to the `update_artifact` declaration (`stakeholder` is shared). */
export const TEST_ARTIFACT_PARAMETERS = {
  description: {
    type: "string" as const,
    description: "prototype_plan: what the team will build, in the team's words.",
  },
  users: { type: "string" as const, description: "prototype_plan: who will try it." },
  task: { type: "string" as const, description: "prototype_plan: the task they will try." },
  testGoal: {
    type: "string" as const,
    description: "prototype_plan: what the team wants to learn.",
  },
  successSignal: {
    type: "string" as const,
    description: "prototype_plan: how the team will know it worked.",
  },
  question: {
    type: "string" as const,
    description: "test_question: one open question for the real customer, as the team wrote it.",
  },
  feedback: {
    type: "string" as const,
    description: "test_feedback: what a real person said or did, exactly as the team reported it.",
  },
  kind: {
    type: "string" as const,
    description: "test_feedback: a quote or an observed behaviour.",
    enum: [...FEEDBACK_KINDS],
  },
  feedbackId: {
    type: "string" as const,
    description: "change_decision: the feedback id, e.g. f2.",
  },
  change: { type: "string" as const, description: "change_decision: the change, team's words." },
  decision: {
    type: "string" as const,
    description: "change_decision: the team's decision.",
    enum: [...DECISION_KINDS],
  },
  reason: { type: "string" as const, description: "change_decision: why, in the team's words." },
};

export const TEST_ARTIFACT_HELP = {
  prototype_plan:
    "prototype_plan (prototype): all five of description, users, task, testGoal, successSignal from the team's words; a new call replaces the plan. ",
  test_question: "test_question (test): question (+ stakeholder if the team named one). ",
  test_feedback:
    "test_feedback (test): stakeholder, feedback, kind; only feedback the team brought from a real person, never invented. ",
  change_decision:
    "change_decision (test): feedbackId, change, decision, reason, all as the team said them. ",
} as const;

type Check = { ok: true; call: TestArtifactCall } | { ok: false; reason: string };

const length = (text: string) => Array.from(text).length;
const text = (value: unknown) =>
  typeof value === "string" ? value.replace(/\s+/gu, " ").trim() : "";

function field(args: Record<string, unknown>, key: string, max: number) {
  const value = text(args[key]);
  if (!value) return { reason: `empty ${key}` };
  if (length(value) > max) return { reason: `${key} too long` };
  return { value };
}

/** Shape check of the four Prototype / Test types; null for any other type. */
export function validateTestArtifactCall(args: Record<string, unknown>): Check | null {
  const name = "update_artifact" as const;
  switch (args.type) {
    case "prototype_plan": {
      const out: Record<string, string> = {};
      for (const key of PLAN_FIELDS) {
        const f = field(args, key, PLAN_LIMITS[key]);
        if (f.value === undefined) return { ok: false, reason: f.reason };
        out[key] = f.value;
      }
      const { description, users, task, testGoal, successSignal } = out;
      return {
        ok: true,
        call: { name, type: "prototype_plan", description, users, task, testGoal, successSignal },
      };
    }
    case "test_question": {
      const q = field(args, "question", MAX_QUESTION_CHARS);
      if (q.value === undefined) return { ok: false, reason: q.reason };
      const s = text(args.stakeholder);
      if (length(s) > STAKEHOLDER_CHARS) return { ok: false, reason: "stakeholder too long" };
      const call: TestArtifactCall = { name, type: "test_question", question: q.value };
      if (s) call.stakeholder = s;
      return { ok: true, call };
    }
    case "test_feedback": {
      const s = field(args, "stakeholder", STAKEHOLDER_CHARS);
      if (s.value === undefined) return { ok: false, reason: s.reason };
      const f = field(args, "feedback", MAX_FEEDBACK_CHARS);
      if (f.value === undefined) return { ok: false, reason: f.reason };
      if (!(FEEDBACK_KINDS as readonly unknown[]).includes(args.kind)) {
        return { ok: false, reason: "unknown feedback kind" };
      }
      const kind = args.kind as FeedbackKind;
      return {
        ok: true,
        call: { name, type: "test_feedback", stakeholder: s.value, feedback: f.value, kind },
      };
    }
    case "change_decision": {
      const feedbackId = text(args.feedbackId);
      if (!/^f\d{1,3}$/u.test(feedbackId)) return { ok: false, reason: "bad feedback id" };
      if (!(DECISION_KINDS as readonly unknown[]).includes(args.decision)) {
        return { ok: false, reason: "unknown decision" };
      }
      const change = field(args, "change", MAX_DECISION_CHARS);
      if (change.value === undefined) return { ok: false, reason: change.reason };
      const reason = field(args, "reason", MAX_DECISION_CHARS);
      if (reason.value === undefined) return { ok: false, reason: reason.reason };
      return {
        ok: true,
        call: {
          name,
          type: "change_decision",
          feedbackId,
          change: change.value,
          decision: args.decision as ChangeDecisionKind,
          reason: reason.value,
        },
      };
    }
    default:
      return null;
  }
}
