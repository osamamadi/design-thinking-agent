// Applying the `update_artifact` calls of one reply (pure): stage gating, then the guards of
// src/lib/stage (the students' own words), then the new artifact versions.
// Version rule: persona bumps per accepted call (as in Phase 2); every other artifact bumps
// ONCE per turn, however many of its calls were accepted (one save = one `artifact_saved`).
import { checkChosenIdea, checkRating, upsertRating } from "@/lib/stage/convergent-guards";
import { checkProblem, checkValue, upsertValue } from "@/lib/stage/define-guards";
import {
  checkCompanionIdea,
  checkIdeaText,
  matchTeamIdea,
  nextIdeaId,
} from "@/lib/stage/ideate-guards";
import { studentWrotePersona } from "@/lib/stage/student-input";
import type { StudentText } from "@/lib/stage/text-match";
import type { Artifacts, IdeaItem, StageId } from "@/lib/types";
import type { ArtifactCall, ArtifactCallType } from "./artifact-tool";
import { applyTestArtifactCall } from "./apply-test-artifacts";

/** The artifacts this turn changed (full new values); absent = untouched. */
export type ArtifactEffects = Partial<Required<Artifacts>>;

export interface ArtifactOutcome {
  effects: ArtifactEffects;
  applied: ArtifactCall[];
  ignored: { name: string; reason: string }[];
}

/** The only stage where each artifact type may be saved. */
export const ARTIFACT_STAGE: Record<ArtifactCallType, StageId> = {
  persona: "empathy",
  problem: "define",
  values: "define",
  idea: "ideate-divergent",
  ratings: "ideate-convergent",
  chosen_idea: "ideate-convergent",
  prototype_plan: "prototype",
  test_question: "test",
  test_feedback: "test",
  change_decision: "test",
};

// Team ideas before companion ideas: the companion builds on what the team wrote this turn.
// Feedback before decisions: a decision may point to feedback saved in the same turn.
const ORDER: ArtifactCallType[] = [
  "persona",
  "problem",
  "values",
  "idea",
  "ratings",
  "chosen_idea",
  "prototype_plan",
  "test_question",
  "test_feedback",
  "change_decision",
];
const rank = (call: ArtifactCall) =>
  ORDER.indexOf(call.type) * 2 + (call.type === "idea" && call.author === "companion" ? 1 : 0);

const versioned = (previous: { version: number } | undefined, now: number) => ({
  updatedAt: now,
  version: (previous?.version ?? 0) + 1,
});

export function applyArtifactCalls(
  stage: StageId,
  saved: Artifacts,
  calls: readonly ArtifactCall[],
  messages: readonly StudentText[],
  now: number,
  /** The brief's customer + stakeholders text (feedback stakeholders may come from it). */
  briefStakeholders = "",
): ArtifactOutcome {
  const effects: ArtifactEffects = {};
  const applied: ArtifactCall[] = [];
  const ignored: ArtifactOutcome["ignored"] = [];
  const ideas: IdeaItem[] = [...(saved.ideas?.items ?? [])];
  let teamIdeasFromCurrentMessage = 0;
  let companionIdeas = 0;

  const reject = (reason: string) => ignored.push({ name: "update_artifact", reason });
  for (const call of [...calls].sort((a, b) => rank(a) - rank(b))) {
    if (stage !== ARTIFACT_STAGE[call.type]) {
      reject(`${call.type} can only be saved in ${ARTIFACT_STAGE[call.type]}`);
      continue;
    }
    const current: Artifacts = { ...saved, ...effects };
    switch (call.type) {
      case "persona": {
        if (!studentWrotePersona(messages.map((m) => m.text))) {
          reject(
            "the students did not write a persona (no own text of 30+ words in their last 3 messages)",
          );
          continue;
        }
        effects.persona = { content: call.content, ...versioned(current.persona, now) };
        break;
      }
      case "problem": {
        const reason = checkProblem(call, messages);
        if (reason) {
          reject(reason);
          continue;
        }
        const { hmw, mainValue, stakeholder } = call;
        effects.problem = { hmw, mainValue, stakeholder, ...versioned(saved.problem, now) };
        break;
      }
      case "values": {
        const items = current.values?.items ?? [];
        const reason = checkValue(call.value, messages, items);
        if (reason) {
          reject(reason);
          continue;
        }
        const { value, stakeholder, priority } = call;
        effects.values = {
          items: upsertValue(items, { value, stakeholder, priority }),
          ...versioned(saved.values, now),
        };
        break;
      }
      case "idea": {
        const shape = checkIdeaText(call.text, ideas);
        if (shape) {
          reject(shape);
          continue;
        }
        const idea: IdeaItem = {
          id: nextIdeaId(ideas),
          text: call.text,
          author: call.author,
          createdAt: now,
        };
        if (call.author === "team") {
          const match = matchTeamIdea(call.text, messages);
          if (!match) {
            reject("the idea is not in the team's last 3 messages");
            continue;
          }
          if (match.authorName) idea.authorName = match.authorName;
          if (match.inCurrentMessage) teamIdeasFromCurrentMessage++;
        } else {
          const reason = checkCompanionIdea({ teamIdeasFromCurrentMessage, companionIdeas });
          if (reason) {
            reject(reason);
            continue;
          }
          companionIdeas++;
        }
        ideas.push(idea);
        effects.ideas = { items: [...ideas], ...versioned(saved.ideas, now) };
        break;
      }
      case "ratings": {
        const { ideaId, desirability, feasibility, viability, innovation, complexity } = call;
        const levels = { desirability, feasibility, viability, innovation, complexity };
        const check = checkRating(ideaId, levels, messages, current);
        if (!check.ok) {
          reject(check.reason);
          continue;
        }
        effects.ratings = {
          items: upsertRating(current.ratings?.items ?? [], check.rating),
          ...versioned(saved.ratings, now),
        };
        break;
      }
      case "chosen_idea": {
        const reason = checkChosenIdea(
          call.ideaId,
          call.justification,
          messages,
          current.ideas?.items ?? [],
        );
        if (reason) {
          reject(reason);
          continue;
        }
        const { ideaId, justification } = call;
        effects.chosenIdea = { ideaId, justification, ...versioned(saved.chosenIdea, now) };
        break;
      }
      case "prototype_plan":
      case "test_question":
      case "test_feedback":
      case "change_decision": {
        const result = applyTestArtifactCall(
          call,
          current,
          saved,
          messages,
          briefStakeholders,
          now,
        );
        if (!result.ok) {
          reject(result.reason);
          continue;
        }
        Object.assign(effects, result.patch);
        break;
      }
    }
    applied.push(call);
  }
  return { effects, applied, ignored };
}
