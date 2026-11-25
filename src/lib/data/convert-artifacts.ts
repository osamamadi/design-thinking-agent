// projects/{id}.artifacts raw data -> Artifacts (tolerant: a malformed entry is dropped, never
// guessed). Timestamps may be Firestore Timestamps or epoch ms (see toMillis). Items inside
// arrays keep epoch ms (the Admin store converts "*At" fields of maps only).
import type {
  Artifacts,
  ChosenIdeaArtifact,
  IdeaItem,
  IdeaRating,
  Level,
  ProblemArtifact,
  ValueItem,
} from "@/lib/types";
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
  return artifacts;
}
