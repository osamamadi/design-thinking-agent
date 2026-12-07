"use client";

import { he } from "@/i18n/he";
import { pt } from "@/i18n/prototype.he";
import type { Artifacts } from "@/lib/types";
import { PlanBody, SimulationsBody } from "./PrototypeSections";
import { Section } from "./Section";
import { DecisionsBody, FeedbackBody, QuestionsBody } from "./TestSections";
import { WireframeBody } from "./WireframeSection";
import { feedbackNumbers, type ArtifactKey } from "./logic";

export interface LaterSectionsProps {
  artifacts: Artifacts;
  /** Keys that exist and are not empty (from presentKeys). */
  keys: readonly ArtifactKey[];
  updated: ReadonlySet<ArtifactKey>;
  headingLevel?: 2 | 3;
  /** Students in the chat: opens the wireframe editor. Absent = read-only (admin, end screen). */
  onEditWireframe?: () => void;
  wide?: boolean;
}

/** Prototype and Test on the wall: plan, sketch, simulations, then questions, feedback, decisions. */
export function LaterSections(props: LaterSectionsProps) {
  const { artifacts, keys, updated, headingLevel, onEditWireframe, wide } = props;
  const { prototypePlan, wireframes, simulations, testQuestions, testFeedback, changeDecisions } =
    artifacts;
  const s = he.artifacts.sections;
  const has = (k: ArtifactKey) => keys.includes(k);
  const common = (k: ArtifactKey) => ({ kind: k, title: s[k], updated: updated.has(k), headingLevel });
  const vague = testFeedback?.items.filter((f) => f.warning === "vague").length ?? 0;

  return (
    <>
      {has("prototypePlan") && prototypePlan && (
        <Section {...common("prototypePlan")} meta={pt.plan.version(prototypePlan.version)}>
          <PlanBody plan={prototypePlan} />
        </Section>
      )}
      {has("wireframes") && wireframes && (
        <Section {...common("wireframes")}>
          <WireframeBody wireframes={wireframes} onEdit={onEditWireframe} wide={wide} />
        </Section>
      )}
      {has("simulations") && simulations && (
        <Section {...common("simulations")} meta={pt.simulation.count(simulations.items.length)}>
          <SimulationsBody items={simulations.items} />
        </Section>
      )}
      {has("testQuestions") && testQuestions && (
        <Section {...common("testQuestions")} meta={pt.questions.count(testQuestions.items.length)}>
          <QuestionsBody items={testQuestions.items} />
        </Section>
      )}
      {has("testFeedback") && testFeedback && (
        <Section {...common("testFeedback")} meta={pt.feedback.count(testFeedback.items.length, vague)}>
          <FeedbackBody items={testFeedback.items} />
        </Section>
      )}
      {has("changeDecisions") && changeDecisions && (
        <Section {...common("changeDecisions")}>
          <DecisionsBody
            items={changeDecisions.items}
            feedbackNumbers={feedbackNumbers(testFeedback?.items)}
          />
        </Section>
      )}
    </>
  );
}
