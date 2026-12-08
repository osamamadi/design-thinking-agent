// Which student-flow screen comes next (pure; used by useStudentFlow).
// admin -> ready; student: consent -> workshop -> team -> ready, or -> end once the admin closed
// the team's workshop (summary + questionnaire; reopening brings the student back to ready). A pending join link (or the join
// screen holding for one) turns "team" back into "workshop", so the flow lands on /join.
import type { LoadStatus, UseStudentFlowResult, UserProfile } from "@/lib/types";

export interface FlowStepInput {
  /** null while auth is loading or signed out. */
  user: Pick<UserProfile, "role" | "researchConsent" | "activeWorkshop"> | null;
  /** POST /api/session answered (the role on the user doc is the server's). */
  sessionChecked: boolean;
  teamStatus: LoadStatus;
  hasTeam: boolean;
  /** A join link is pending for a student who has a workshop but no room (pending-join.ts). */
  pendingJoin?: boolean;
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
  if (!user.activeWorkshop) return { status: "ready", step: "workshop" };
  if (input.teamStatus !== "ready") return { status: input.teamStatus, step: "team" };
  if (input.hasTeam) return { status: "ready", step: input.workshopClosed ? "end" : "ready" };
  return { status: "ready", step: input.pendingJoin ? "workshop" : "team" };
}
