// flowStep and a closed workshop (docs/must-list-contract.md A2): a student with a team in a
// closed workshop goes to "end"; admins are unaffected; reopening returns them to "ready".
import { describe, expect, it } from "vitest";
import { flowStep, type FlowStepInput } from "./step";

const student = {
  role: "student" as const,
  researchConsent: { agreed: true, at: 1 },
  activeWorkshop: { id: "w1", name: "W" },
};
const base: FlowStepInput = { user: student, sessionChecked: true, teamStatus: "ready", hasTeam: true };

describe("flowStep with a closed workshop", () => {
  it("sends a student with a team to the end screen", () => {
    expect(flowStep({ ...base, workshopClosed: true })).toEqual({ status: "ready", step: "end" });
  });

  it("returns to ready when the workshop is open (missing = open)", () => {
    expect(flowStep({ ...base, workshopClosed: false })).toEqual({ status: "ready", step: "ready" });
    expect(flowStep(base)).toEqual({ status: "ready", step: "ready" });
  });

  it("never affects admins", () => {
    const admin = { ...student, role: "admin" as const };
    expect(flowStep({ ...base, user: admin, workshopClosed: true })).toEqual({
      status: "ready",
      step: "ready",
    });
  });

  it("earlier steps still come first", () => {
    expect(flowStep({ ...base, hasTeam: false, workshopClosed: true }).step).toBe("team");
    expect(flowStep({ ...base, teamStatus: "loading", workshopClosed: true })).toEqual({
      status: "loading",
      step: "team",
    });
    expect(
      flowStep({ ...base, user: { ...student, activeWorkshop: null }, workshopClosed: true }).step,
    ).toBe("workshop");
    expect(
      flowStep({ ...base, user: { ...student, researchConsent: null }, workshopClosed: true }).step,
    ).toBe("consent");
  });
});
