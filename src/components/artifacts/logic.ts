// Pure helpers for the "our work" panel (unit-tested in logic.test.ts). No React, no clock.
import type {
  Artifacts,
  IdeaItem,
  IdeaRating,
  IdeasArtifact,
  Level,
  StageHistoryEntry,
  StageId,
  ValueItem,
  WireframeVersion,
} from "@/lib/types";
import { STAGES } from "@/lib/types";

/** Panel order = the order the stages produce them. */
export const ARTIFACT_KEYS = [
  "persona",
  "problem",
  "values",
  "ideas",
  "ratings",
  "chosenIdea",
  "prototypePlan",
  "wireframes",
  "simulations",
  "testQuestions",
  "testFeedback",
  "changeDecisions",
] as const satisfies readonly (keyof Artifacts)[];
export type ArtifactKey = (typeof ARTIFACT_KEYS)[number];

/** The stage whose colour a section carries (where the artifact was made). */
export const artifactStage: Record<ArtifactKey, StageId> = {
  persona: "empathy",
  problem: "define",
  values: "define",
  ideas: "ideate-divergent",
  ratings: "ideate-convergent",
  chosenIdea: "ideate-convergent",
  prototypePlan: "prototype",
  wireframes: "prototype",
  simulations: "prototype",
  testQuestions: "test",
  testFeedback: "test",
  changeDecisions: "test",
};

/** The newest wireframe version (highest number); null when there is none. */
export function latestWireframe(
  items: readonly WireframeVersion[] | undefined,
): WireframeVersion | null {
  let best: WireframeVersion | null = null;
  for (const w of items ?? []) if (!best || w.number > best.number) best = w;
  return best;
}

/** Feedback ids numbered in the order they were saved (1-based); decisions refer to them. */
export function feedbackNumbers(items: readonly { id: string }[] | undefined): Map<string, number> {
  return new Map((items ?? []).map((f, i) => [f.id, i + 1]));
}

/** Steps of the stage path: the first stage, then where every move (forward or back) went. */
export interface PathStep {
  stage: StageId;
  /** This step was a move back to an earlier stage. */
  back: boolean;
}
export function stagePath(history: readonly StageHistoryEntry[], current: StageId): PathStep[] {
  const order = (s: StageId) => STAGES.indexOf(s);
  const steps: PathStep[] = [{ stage: history[0]?.from ?? current, back: false }];
  for (const h of history) steps.push({ stage: h.to, back: order(h.to) < order(h.from) });
  return steps;
}

export type VersionMap = Partial<Record<ArtifactKey, number>>;

export function versionMap(artifacts: Artifacts): VersionMap {
  const map: VersionMap = {};
  for (const key of ARTIFACT_KEYS) {
    const v = artifacts[key]?.version;
    if (typeof v === "number") map[key] = v;
  }
  return map;
}

/** Stable string of the versions, to notice a change cheaply during render. */
export function versionSignature(map: VersionMap): string {
  return ARTIFACT_KEYS.map((k) => map[k] ?? 0).join(".");
}

/**
 * Artifacts that are new or got a higher version since `prev`. `prev === null` is the first load:
 * nothing counts as changed then (no pulse on opening the chat).
 */
export function changedKeys(prev: VersionMap | null, next: VersionMap): ArtifactKey[] {
  if (!prev) return [];
  return ARTIFACT_KEYS.filter((k) => {
    const n = next[k];
    if (n === undefined) return false;
    const p = prev[k];
    return p === undefined || n > p;
  });
}

/** Which sections exist (each section renders only when its artifact is there and not empty). */
export function presentKeys(artifacts: Artifacts | null | undefined): ArtifactKey[] {
  if (!artifacts) return [];
  return ARTIFACT_KEYS.filter((k) => {
    const a = artifacts[k];
    if (!a) return false;
    if ("items" in a) return a.items.length > 0;
    return true;
  });
}

/** Most important first; equal priorities keep their saved order. */
export function sortValues(items: readonly ValueItem[]): ValueItem[] {
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => a.item.priority - b.item.priority || a.i - b.i)
    .map(({ item }) => item);
}

/** Ideas are numbered in the order they were added (1-based); ratings refer to these numbers. */
export function ideaNumbers(ideas: IdeasArtifact | undefined): Map<string, number> {
  return new Map((ideas?.items ?? []).map((idea, i) => [idea.id, i + 1]));
}

export interface IdeaCounts {
  total: number;
  team: number;
  companion: number;
}

export function ideaCounts(items: readonly IdeaItem[]): IdeaCounts {
  const team = items.filter((i) => i.author === "team").length;
  return { total: items.length, team, companion: items.length - team };
}

export const LEVELS = ["low", "medium", "high"] as const satisfies readonly Level[];

/** 1 = low, 2 = medium, 3 = high (the meter's filled bars). */
export function levelRank(level: Level): 1 | 2 | 3 {
  return level === "low" ? 1 : level === "medium" ? 2 : 3;
}

/** Position along an axis as a share of its length: low near the start, medium on the midline. */
export function levelPosition(level: Level): number {
  return level === "low" ? 1 / 6 : level === "medium" ? 1 / 2 : 5 / 6;
}

export interface MatrixPoint {
  ideaId: string;
  /** Idea number on the board (1-based), or null when the idea is no longer on the board. */
  number: number | null;
  innovation: Level;
  complexity: Level;
  /** 0..1 along complexity (inline start = low) and innovation (bottom = low). */
  x: number;
  y: number;
  /** Several ideas in the same cell are spread around its centre: index and count. */
  slot: number;
  slotCount: number;
}

/** Places each rated idea on the innovation x complexity grid; ideas sharing a cell get slots. */
export function placeRatings(
  ratings: readonly IdeaRating[],
  numbers: ReadonlyMap<string, number>,
): MatrixPoint[] {
  const sorted = [...ratings].sort(
    (a, b) => (numbers.get(a.ideaId) ?? Infinity) - (numbers.get(b.ideaId) ?? Infinity),
  );
  const cellOf = (r: IdeaRating) => `${r.complexity}/${r.innovation}`;
  const counts = new Map<string, number>();
  for (const r of sorted) counts.set(cellOf(r), (counts.get(cellOf(r)) ?? 0) + 1);
  const seen = new Map<string, number>();
  return sorted.map((r) => {
    const cell = cellOf(r);
    const slot = seen.get(cell) ?? 0;
    seen.set(cell, slot + 1);
    return {
      ideaId: r.ideaId,
      number: numbers.get(r.ideaId) ?? null,
      innovation: r.innovation,
      complexity: r.complexity,
      x: levelPosition(r.complexity),
      y: levelPosition(r.innovation),
      slot,
      slotCount: counts.get(cell) ?? 1,
    };
  });
}

/**
 * Offset (in px) of a slot around its cell centre. Dots are 28px: two sit side by side 32px apart,
 * three or more on a ring whose neighbours are >= 30px apart (up to 4 never cover each other).
 */
export function slotOffset(slot: number, count: number): { dx: number; dy: number } {
  if (count <= 1) return { dx: 0, dy: 0 };
  if (count === 2) return { dx: slot === 0 ? -16 : 16, dy: 0 };
  const radius = count === 3 ? 18 : 22;
  const angle = (2 * Math.PI * slot) / count - Math.PI / 2;
  return { dx: Math.round(Math.cos(angle) * radius), dy: Math.round(Math.sin(angle) * radius) };
}
