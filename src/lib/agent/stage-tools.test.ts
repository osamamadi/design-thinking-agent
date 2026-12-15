// Track B (docs/simplify-contract.md): each model call gets only its stage's tools.
import { describe, expect, it } from "vitest";
import { STAGES } from "@/lib/types";
import { UPDATE_ARTIFACT_DECLARATION } from "./artifact-tool";
import { TOOL_DECLARATIONS, toolsForStage } from "./tools";

const names = (stage: (typeof STAGES)[number]) => toolsForStage(stage).map((t) => t.name);
const artifactTypes = (stage: (typeof STAGES)[number]) =>
  toolsForStage(stage)[0].parameters.properties.type.enum;

describe("toolsForStage", () => {
  it("sends each stage only the tools it uses", () => {
    expect(names("empathy")).toEqual([
      "update_artifact",
      "record_evidence",
      "suggest_stage_transition",
      "flag_shortcut_request",
    ]);
    for (const stage of ["define", "ideate-divergent", "ideate-convergent"] as const) {
      expect(names(stage)).toEqual([
        "update_artifact",
        "suggest_stage_transition",
        "flag_shortcut_request",
      ]);
    }
    expect(names("prototype")).toEqual([
      "update_artifact",
      "suggest_stage_transition",
      "flag_shortcut_request",
      "render_wireframe",
      "simulate_stakeholder",
    ]);
    expect(names("test")).toEqual(["update_artifact", "flag_shortcut_request", "render_wireframe"]);
  });

  it("update_artifact carries only the stage's types and their parameters", () => {
    expect(artifactTypes("empathy")).toEqual(["persona"]);
    expect(artifactTypes("define")).toEqual(["problem", "values"]);
    expect(artifactTypes("ideate-divergent")).toEqual(["idea"]);
    expect(artifactTypes("ideate-convergent")).toEqual(["ratings", "chosen_idea"]);
    expect(artifactTypes("prototype")).toEqual(["prototype_plan"]);
    expect(artifactTypes("test")).toEqual(["test_question", "test_feedback", "change_decision"]);
    const empathy = toolsForStage("empathy")[0];
    expect(Object.keys(empathy.parameters.properties)).toEqual(["type", "content"]);
    expect(empathy.description).toContain("persona (empathy)");
    expect(empathy.description).not.toContain("ratings");
  });

  it("every stage declaration is a subset of the full declaration the server validates", () => {
    const all = UPDATE_ARTIFACT_DECLARATION.parameters.properties;
    for (const stage of STAGES) {
      for (const [key, value] of Object.entries(toolsForStage(stage)[0].parameters.properties)) {
        if (key !== "type") expect(value).toEqual(all[key]);
      }
      for (const tool of toolsForStage(stage).slice(1)) {
        expect(TOOL_DECLARATIONS).toContainEqual(tool);
      }
    }
  });
});
