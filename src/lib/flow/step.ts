// Which student-flow screen comes next (pure; used by useStudentFlow).
// admin -> ready; student: consent -> team -> ready, or -> end once the admin closed the team's
// workshop (summary + questionnaire; reopening brings the student back to ready).
// Every student is in the one default workshop (docs/simplify-contract.md, Track A): the
// "workshop" step (join by code) is DISABLED (docs/DISABLED-FEATURES.md); the type value stays.
import type { LoadStatus, UseStudentFlowResult, UserProfile } from "@/lib/types";

export interface FlowStepInput {
  /** null while auth is loading or signed out. */
  user: Pick<UserProfile, "role" | "researchConsent"> | null;
  /**
   * POST /api/session answered: the role on the user doc is the server's, and the server has
   * pointed the student's `activeWorkshop` at the default workshop (rooms and team actions use it).
   */
  sessionChecked: boolean;
  /** The student's team in the default workshop (useMyTeam). */
  teamStatus: LoadStatus;
  hasTeam: boolean;
  /** The student's team is in a closed workshop (`Team.workshopClosed`). */
  workshopClosed?: boolean;
}

export function flowStep(input: FlowStepInput): UseStudentFlowResult {
  const { user } = input;
  if (!user) return { status: "loading", step: "consent" };
  if (user.role === "admin") return { status: "ready", step: "ready" };
  if (!user.researchConsent) {
    // A brand-new user is "student" until the server set the role: wait for /api/session so a
    // new lecturer is never sent to the consent screen.
    return input.sessionChecked
      ? { status: "ready", step: "consent" }
      : { status: "loading", step: "consent" };
  }
  if (input.teamStatus !== "ready") return { status: input.teamStatus, step: "team" };
  if (input.hasTeam) return { status: "ready", step: input.workshopClosed ? "end" : "ready" };
  // The rooms list and room actions need the default workshop (the session call creates it).
  return { status: input.sessionChecked ? "ready" : "loading", step: "team" };
}
