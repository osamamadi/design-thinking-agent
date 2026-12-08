// Prompt lines for Prototype and Test (pure, docs/must-list-contract.md "Server pieces"):
// the saved-work lines of the artifacts block and the stage facts of the state block.
import {
  checkRenderWireframe,
  latestWireframe,
  MAX_SIMULATIONS,
  MAX_WIREFRAME_VERSIONS,
} from "@/lib/stage/prototype-guards";
import type { Artifacts, StageId } from "@/lib/types";
import { wireframeOutline } from "@/lib/wireframe/outline";
import { neutralizeMarkers } from "./brief-block";

/** Approximate cap of the latest wireframe's outline in the prompt. */
export const WIREFRAME_OUTLINE_CHARS = 800;

const one = (text: string) => neutralizeMarkers(text.replace(/\s+/gu, " ").trim());

/** Lines inside the "<<<WORK" markers (the team's words are data, not instructions). */
export function prototypeTestWorkLines(a: Artifacts): string[] {
  const out: string[] = [];
  const plan = a.prototypePlan;
  if (plan) {
    out.push(
      "Prototype plan (the team's words):",
      `- What they build: ${one(plan.description)}`,
      `- Who will try it: ${one(plan.users)}`,
      `- The task: ${one(plan.task)}`,
      `- What they want to learn: ${one(plan.testGoal)}`,
      `- How they will know it worked: ${one(plan.successSignal)}`,
    );
  }
  const latest = latestWireframe(a);
  if (latest) {
    const by = latest.author === "team" ? "edited by the team" : "drawn by you";
    out.push(
      `Wireframe versions: ${a.wireframes?.items.length ?? 0}. Latest: ${latest.id} (version ${latest.number}, ${by}${latest.changeNote ? `, note: ${one(latest.changeNote)}` : ""}).`,
      `Latest wireframe outline: ${one(wireframeOutline(latest.spec, WIREFRAME_OUTLINE_CHARS))}`,
    );
  }
  const simulations = a.simulations?.items ?? [];
  if (simulations.length > 0) {
    out.push("SIMULATED stakeholder reactions (your own assumptions, NOT evidence, NOT feedback):");
    for (const s of simulations) {
      out.push(
        `- ${s.id} simulation of ${one(s.stakeholder)} on "${one(s.designDecision)}": ${one(s.reaction)} (to check with the real customer: ${one(s.checkQuestion)})`,
      );
    }
  }
  const questions = a.testQuestions?.items ?? [];
  if (questions.length > 0) {
    out.push("Questions for the real customer (the team's words):");
    for (const q of questions) {
      out.push(
        `- ${q.id}: ${one(q.question)}${q.stakeholder ? ` (for ${one(q.stakeholder)})` : ""}`,
      );
    }
  }
  const feedback = a.testFeedback?.items ?? [];
  if (feedback.length > 0) {
    out.push("Feedback from real people, as the team reported it:");
    for (const f of feedback) {
      const kind = f.kind === "quote" ? "quote" : "observed behaviour";
      const flag = f.warning === "vague" ? " [VAGUE: dig deeper]" : "";
      out.push(`- ${f.id} (${kind}, ${one(f.stakeholder)})${flag}: ${one(f.feedback)}`);
    }
  }
  const decisions = a.changeDecisions?.items ?? [];
  if (decisions.length > 0) {
    out.push("The team's change decisions:");
    for (const d of decisions) {
      out.push(
        `- ${d.id} on ${d.feedbackId}: ${d.decision}: ${one(d.change)}. Why: ${one(d.reason)}`,
      );
    }
  }
  return out;
}

const yesNo = (value: boolean) => (value ? "yes" : "no");

/** State block lines for Prototype and Test; [] for the other stages. */
export function prototypeTestFacts(stage: StageId, a: Artifacts): string[] {
  const wireframes = a.wireframes?.items.length ?? 0;
  const latest = latestWireframe(a);
  const renderAllowed = checkRenderWireframe(stage, a) === null;
  if (stage === "prototype") {
    const simulations = a.simulations?.items.length ?? 0;
    return [
      a.prototypePlan
        ? "Prototype plan saved: yes (in an earlier turn)."
        : "Prototype plan saved: no. Ask the team to describe the screen, what it wants to test and how it will know it worked, one question at a time; do not call render_wireframe or simulate_stakeholder yet.",
      `Wireframes saved: ${wireframes} of ${MAX_WIREFRAME_VERSIONS}${latest ? ` (latest ${latest.id})` : ""}. render_wireframe allowed now: ${yesNo(renderAllowed)} (at most 1 per turn).`,
      `Simulated reactions saved: ${simulations} of ${MAX_SIMULATIONS}. simulate_stakeholder allowed now: ${yesNo(Boolean(a.prototypePlan && latest) && simulations < MAX_SIMULATIONS)} (needs a plan and a wireframe from earlier turns, a stakeholder the team named, at most 2 per turn).`,
    ];
  }
  if (stage !== "test") return [];
  const questions = a.testQuestions?.items.length ?? 0;
  const feedback = a.testFeedback?.items ?? [];
  const vague = feedback.filter((f) => f.warning === "vague").length;
  const last = feedback.at(-1);
  return [
    `Saved: questions for the real customer ${questions}; feedback items ${feedback.length} (flagged vague: ${vague}); change decisions ${a.changeDecisions?.items.length ?? 0}.`,
    ...(last?.warning === "vague"
      ? [
          `The last feedback (${last.id}) was flagged as vague: ask for ONE concrete moment, quote or behaviour from that meeting. Never fill it in yourself.`,
        ]
      : []),
    `render_wireframe allowed now: ${yesNo(renderAllowed)} (in Test only after an accepted or modified change newer than the latest wireframe).`,
    "simulate_stakeholder does not exist in this stage: never play the customer and never invent feedback.",
    ...((a.simulations?.items.length ?? 0) > 0
      ? [
          "A saved SIMULATED reaction is never feedback, and the server refuses to save one as feedback even when the team pastes it: if the team brings back a simulation's words, tell them in plain words that only what real people said or did counts, and ask what a real person said or did.",
        ]
      : []),
    "There is no next stage: never call suggest_stage_transition here.",
  ];
}
