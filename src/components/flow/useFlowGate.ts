"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useStudentFlow } from "@/lib/hooks";
import { pathForStep, type FlowScreen } from "./routes";

export type GateState = "pending" | "show" | "error";

/**
 * Keeps a flow screen (/consent, /join, /team) for the student whose next step it is.
 * Everyone else is sent on: signed out -> /sign-in, onboarding -> /onboarding, staff/admin -> /,
 * a student at another step -> that step's screen ("ready" -> /).
 * `hold` keeps the screen open after its step is done (the team code reveal on /team).
 */
export function useFlowGate(screen: FlowScreen, hold = false): GateState {
  const { status, user } = useAuth();
  const flow = useStudentFlow();
  const router = useRouter();

  let target: string | null = null;
  if (status === "signed-out") target = "/sign-in";
  else if (status === "signed-in" && user) {
    if (!user.onboardingCompleted) target = "/onboarding";
    else if (user.role === "staff" || user.role === "admin") target = "/";
    else if (flow.status === "ready" && flow.step !== screen && !(hold && flow.step === "ready"))
      target = pathForStep(flow.step);
  }

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (target || status !== "signed-in" || !user) return "pending";
  if (hold) return "show";
  if (flow.status === "error") return "error";
  return flow.status === "ready" ? "show" : "pending";
}
