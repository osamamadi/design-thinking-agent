// Welcome back (pure, docs/simplify-contract.md Track B 8): where the team stands, built from
// saved data only (no model call). Keys only; the UI maps them to Hebrew.
import { MIN_RATED_IDEAS } from "@/lib/stage/convergent-guards";
import { enoughIdeas, MIN_IDEAS_TO_CONVERGE } from "@/lib/stage/ideate-guards";
import type { NextStepKey, Project, WelcomeSummary } from "@/lib/types";

/** The card shows again after this much time away, even in the same browser session. */
export const WELCOME_AGAIN_AFTER_MS = 20 * 60_000;

type SummaryProject = Pick<Project, "stage" | "completedStages" | "artifacts" | "evidence">;
type Next = WelcomeSummary["next"];

const step = (key: NextStepKey, params?: Record<string, number>): Next =>
  params ? { key, params } : { key };

/** The FIRST missing step of the current stage (one line, owner's decision 2026-12-15). */
export function nextStep(project: SummaryProject): Next {
  const a = project.artifacts;
  switch (project.stage) {
    case "empathy":
      if (!project.evidence) return step("empathy_source");
      if (!a.persona?.content.trim()) return step("empathy_persona");
      return step("empathy_move_on");
    case "define":
      if (!(a.values?.items ?? []).some((v) => v.value.trim() && v.stakeholder.trim())) {
        return step("define_value");
      }
      if (!a.problem?.hmw.trim()) return step("define_hmw");
      return step("define_move_on");
    case "ideate-divergent":
      if (!enoughIdeas(a.ideas)) {
        return step("divergent_more_ideas", {
          have: a.ideas?.items.length ?? 0,
          need: MIN_IDEAS_TO_CONVERGE,
        });
      }
      return step("divergent_move_on");
    case "ideate-convergent": {
      const rated = a.ratings?.items.length ?? 0;
      if (rated < MIN_RATED_IDEAS) {
        return step("convergent_rate", { have: rated, need: MIN_RATED_IDEAS });
      }
      if (!a.chosenIdea) return step("convergent_choose");
      return step("convergent_move_on");
    }
    case "prototype":
      if (!a.prototypePlan) return step("prototype_describe");
      if (!a.wireframes?.items.length) return step("prototype_wireframe");
      return step("prototype_what_to_test");
    case "test":
      if (!a.testQuestions?.items.length) return step("test_questions");
      if (!a.testFeedback?.items.length) return step("test_feedback");
      return step("test_finish");
  }
}

export function welcomeSummary(project: SummaryProject): WelcomeSummary {
  const a = project.artifacts;
  const ideas = a.ideas?.items.length ?? 0;
  return {
    stage: project.stage,
    doneStages: [...project.completedStages],
    checks: [
      { key: "persona", done: Boolean(a.persona?.content.trim()) },
      { key: "problem", done: Boolean(a.problem?.hmw.trim()) },
      {
        key: "ideas",
        done: enoughIdeas(a.ideas),
        progress: { have: ideas, need: MIN_IDEAS_TO_CONVERGE },
      },
      { key: "chosen", done: Boolean(a.chosenIdea) },
      { key: "wireframe", done: (a.wireframes?.items.length ?? 0) > 0 },
    ],
    next: nextStep(project),
  };
}

export interface ShowWelcomeInput {
  /** The caller's previous visit (null = first visit: nothing to welcome back to). */
  previousSeenAt: number | null;
  now: number;
  /** The card was already shown in this browser session (sessionStorage). */
  shownThisSession: boolean;
}

export function shouldShowWelcome({
  previousSeenAt,
  now,
  shownThisSession,
}: ShowWelcomeInput): boolean {
  return (
    previousSeenAt != null && (!shownThisSession || now - previousSeenAt > WELCOME_AGAIN_AFTER_MS)
  );
}
