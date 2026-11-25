// Which student-flow screen comes next (pure; used by useStudentFlow).
// staff/admin -> ready; student: consent -> workshop -> team -> ready.
import type { LoadStatus, UseStudentFlowResult, UserProfile } from "@/lib/types";

export interface FlowStepInput {
  /** null while auth is loading or signed out. */
  user: Pick<UserProfile, "role" | "researchConsent" | "activeWorkshop"> | null;
  /** POST /api/session answered (the role on the user doc is the server's). */
  sessionChecked: boolean;
  teamStatus: LoadStatus;
  hasTeam: boolean;
}

export function flowStep(input: FlowStepInput): UseStudentFlowResult {
  const { user } = input;
  if (!user) return { status: "loading", step: "consent" };
  if (user.role === "staff" || user.role === "admin") return { status: "ready", step: "ready" };
  if (!user.researchConsent) {
    // A brand-new user is "student" until the server set the role: wait for /api/session so a
    // new lecturer is never sent to the consent screen.
    return input.sessionChecked
      ? { status: "ready", step: "consent" }
      : { status: "loading", step: "consent" };
  }
  if (!user.activeWorkshop) return { status: "ready", step: "workshop" };
  if (input.teamStatus !== "ready") return { status: input.teamStatus, step: "team" };
  return { status: "ready", step: input.hasTeam ? "ready" : "team" };
}
