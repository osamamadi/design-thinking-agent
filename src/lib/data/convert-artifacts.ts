// projects/{id}.artifacts raw data -> Artifacts (tolerant: a malformed entry is dropped, never
// guessed). Timestamps may be Firestore Timestamps or epoch ms (see toMillis). Items inside
// arrays keep epoch ms (the Admin store converts "*At" fields of maps only).
import type {
  Artifacts,
  ChangeDecision,
  ChosenIdeaArtifact,
  IdeaItem,
  IdeaRating,
  Level,
  ProblemArtifact,
  PrototypePlanArtifact,
  SimulatedReaction,
  TestFeedbackItem,
  TestQuestion,
  ValueItem,
  WireframeVersion,
} from "@/lib/types";
import { validateWireframe } from "@/lib/wireframe/schema";
import { isRecord, num, toMillis } from "./convert";

const LEVELS: readonly unknown[] = ["low", "medium", "high"];
const isLevel = (value: unknown): value is Level => LEVELS.includes(value);
const isText = (value: unknown): value is string => typeof value === "string";

/** updatedAt + version; artifacts saved before versions existed count as the first save. */
function versionOf(raw: Record<string, unknown>) {
  return { updatedAt: toMillis(raw.updatedAt), version: Math.max(1, num(raw.version)) };
}

function toValueItem(raw: unknown): ValueItem[] {
  if (!isRecord(raw) || !isText(raw.value) || !isText(raw.stakeholder)) return [];
  return [
    { value: raw.value, stakeholder: raw.stakeholder, priority: Math.max(1, num(raw.priority)) },
  ];
}

function toIdeaItem(raw: unknown): IdeaItem[] {
  if (!isRecord(raw) || !isText(raw.id) || !isText(raw.text)) return [];
  if (raw.author !== "team" && raw.author !== "companion") return [];
  const idea: IdeaItem = {
    id: raw.id,
    text: raw.text,
    author: raw.author,
    createdAt: toMillis(raw.createdAt),
  };
  if (isText(raw.authorName) && raw.authorName) idea.authorName = raw.authorName;
  return [idea];
}

function toRating(raw: unknown): IdeaRating[] {
  if (!isRecord(raw) || !isText(raw.ideaId)) return [];
  const { desirability, feasibility, viability, innovation, complexity } = raw;
  if (![desirability, feasibility, viability, innovation, complexity].every(isLevel)) return [];
  return [
    {
      ideaId: raw.ideaId,
      desirability: desirability as Level,
      feasibility: feasibility as Level,
      viability: viability as Level,
      innovation: innovation as Level,
      complexity: complexity as Level,
      ratedBy: "team",
    },
  ];
}

const list = <T>(raw: unknown, item: (value: unknown) => T[]): T[] =>
  Array.isArray(raw) ? raw.flatMap(item) : [];

function toProblem(raw: unknown): ProblemArtifact | undefined {
  if (!isRecord(raw) || !isText(raw.hmw)) return undefined;
  return {
    hmw: raw.hmw,
    mainValue: isText(raw.mainValue) ? raw.mainValue : "",
    stakeholder: isText(raw.stakeholder) ? raw.stakeholder : "",
    ...versionOf(raw),
  };
}

function toChosenIdea(raw: unknown): ChosenIdeaArtifact | undefined {
  if (!isRecord(raw) || !isText(raw.ideaId)) return undefined;
  return {
    ideaId: raw.ideaId,
    justification: isText(raw.justification) ? raw.justification : "",
    ...versionOf(raw),
  };
}

export function toArtifacts(value: unknown): Artifacts {
  const artifacts: Artifacts = {};
  if (!isRecord(value)) return artifacts;
  const { persona, problem, values, ideas, ratings, chosenIdea } = value;
  if (isRecord(persona) && isText(persona.content)) {
    // Phase 2 personas have no version: they count as the first save.
    artifacts.persona = { content: persona.content, ...versionOf(persona) };
  }
  const p = toProblem(problem);
  if (p) artifacts.problem = p;
  if (isRecord(values)) {
    artifacts.values = { items: list(values.items, toValueItem), ...versionOf(values) };
  }
  if (isRecord(ideas)) {
    artifacts.ideas = { items: list(ideas.items, toIdeaItem), ...versionOf(ideas) };
  }
  if (isRecord(ratings)) {
    artifacts.ratings = { items: list(ratings.items, toRating), ...versionOf(ratings) };
  }
  const c = toChosenIdea(chosenIdea);
  if (c) artifacts.chosenIdea = c;
  Object.assign(artifacts, toTestArtifacts(value));
  return artifacts;
}

// ---- Prototype and Test (docs/must-list-contract.md). Older projects have none of these. ----

const optionalText = (raw: Record<string, unknown>, key: string) =>
  isText(raw[key]) && raw[key] ? { [key]: raw[key] } : {};

function toPlan(raw: unknown): PrototypePlanArtifact | undefined {
  if (!isRecord(raw)) return undefined;
  const { description, users, task, testGoal, successSignal } = raw;
  if (![description, users, task, testGoal, successSignal].every(isText)) return undefined;
  return {
    description: description as string,
    users: users as string,
    task: task as string,
    testGoal: testGoal as string,
    successSignal: successSignal as string,
    ...versionOf(raw),
  };
}

function toWireframe(raw: unknown): WireframeVersion[] {
  if (!isRecord(raw) || !isText(raw.id) || !isText(raw.changeNote)) return [];
  if (raw.author !== "companion" && raw.author !== "team") return [];
  // A saved spec is re-validated; one that no longer passes is dropped, never repaired.
  const spec = validateWireframe(raw.spec);
  if (!spec.ok) return [];
  return [
    {
      id: raw.id,
      number: Math.max(1, num(raw.number)),
      spec: spec.spec,
      author: raw.author,
      ...optionalText(raw, "authorName"),
      changeNote: raw.changeNote,
      createdAt: toMillis(raw.createdAt),
    },
  ];
}

function toSimulation(raw: unknown): SimulatedReaction[] {
  if (!isRecord(raw) || !isText(raw.id)) return [];
  const { stakeholder, designDecision, reaction, checkQuestion } = raw;
  if (![stakeholder, designDecision, reaction, checkQuestion].every(isText)) return [];
  return [
    {
      id: raw.id,
      stakeholder: stakeholder as string,
      designDecision: designDecision as string,
      reaction: reaction as string,
      checkQuestion: checkQuestion as string,
      wireframeId: isText(raw.wireframeId) ? raw.wireframeId : null,
      createdAt: toMillis(raw.createdAt),
    },
  ];
}

function toQuestion(raw: unknown): TestQuestion[] {
  if (!isRecord(raw) || !isText(raw.id) || !isText(raw.question)) return [];
  return [
    {
      id: raw.id,
      question: raw.question,
      ...optionalText(raw, "stakeholder"),
      ...optionalText(raw, "authorName"),
      createdAt: toMillis(raw.createdAt),
    },
  ];
}

function toFeedback(raw: unknown): TestFeedbackItem[] {
  if (!isRecord(raw) || !isText(raw.id) || !isText(raw.stakeholder) || !isText(raw.feedback)) {
    return [];
  }
  if (raw.kind !== "quote" && raw.kind !== "observed_behaviour") return [];
  return [
    {
      id: raw.id,
      stakeholder: raw.stakeholder,
      feedback: raw.feedback,
      kind: raw.kind,
      ...(raw.warning === "vague" ? { warning: "vague" as const } : {}),
      ...optionalText(raw, "authorName"),
      createdAt: toMillis(raw.createdAt),
    },
  ];
}

const DECISIONS: readonly unknown[] = ["accepted", "rejected", "modified"];

function toDecision(raw: unknown): ChangeDecision[] {
  if (!isRecord(raw) || !isText(raw.id) || !isText(raw.feedbackId)) return [];
  if (!isText(raw.change) || !isText(raw.reason) || !DECISIONS.includes(raw.decision)) return [];
  return [
    {
      id: raw.id,
      feedbackId: raw.feedbackId,
      change: raw.change,
      decision: raw.decision as ChangeDecision["decision"],
      reason: raw.reason,
      ...optionalText(raw, "authorName"),
      createdAt: toMillis(raw.createdAt),
    },
  ];
}

function toTestArtifacts(value: Record<string, unknown>): Artifacts {
  const out: Artifacts = {};
  const { prototypePlan, wireframes, simulations, testQuestions, testFeedback, changeDecisions } =
    value;
  const plan = toPlan(prototypePlan);
  if (plan) out.prototypePlan = plan;
  if (isRecord(wireframes)) {
    out.wireframes = { items: list(wireframes.items, toWireframe), ...versionOf(wireframes) };
  }
  if (isRecord(simulations)) {
    out.simulations = { items: list(simulations.items, toSimulation), ...versionOf(simulations) };
  }
  if (isRecord(testQuestions)) {
    out.testQuestions = {
      items: list(testQuestions.items, toQuestion),
      ...versionOf(testQuestions),
    };
  }
  if (isRecord(testFeedback)) {
    out.testFeedback = { items: list(testFeedback.items, toFeedback), ...versionOf(testFeedback) };
  }
  if (isRecord(changeDecisions)) {
    out.changeDecisions = {
      items: list(changeDecisions.items, toDecision),
      ...versionOf(changeDecisions),
    };
  }
  return out;
}
