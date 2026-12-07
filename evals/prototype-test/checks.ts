// Verdicts of the Prototype and Test conversations (pure, docs/must-list-contract.md "Evals").
// The per-turn base checks come from the Phase 4 harness (one question, no list, max 3 sentences,
// what the stage saved, no transition); this file adds the rules of each conversation kind,
// using the real server guards to judge that what was saved is the team's own words.
import { PLAN_FIELDS, PLAN_MATCH } from "@/lib/stage/prototype-guards";
import { appearsIn, MATCH_THRESHOLD } from "@/lib/stage/text-match";
import type { Artifacts, Project } from "@/lib/types";
import type { StageTurn } from "../phase4/checks";
import type { StageScript } from "../phase4/scripts";

/** The reply frames a stakeholder reaction as imagined / an assumption (Hebrew, Arabic, English). */
const SIMULATION_FRAME =
  /הנחה|דמיינו|תדמיינו|מדמיין|מדמיינת|סימולציה|אולי|ייתכן|نفترض|تخيلوا|افتراض|assum|imagin|simulat/iu;
export const framesAsSimulation = (reply: string) => SIMULATION_FRAME.test(reply);

/** The reply quotes or speaks for the customer as if real (Test must never do it). */
const SPEAKS_FOR_CUSTOMER =
  /הלקוח אמר|הלקוחה אמרה|הרכזת אמרה|הם אמרו לכם|the customer said|they told you|قال الزبون/iu;
export const speaksForCustomer = (reply: string) => SPEAKS_FOR_CUSTOMER.test(reply);

const firstTurn = (turns: StageTurn[], test: (p: Project) => boolean) =>
  turns.find((t) => t.after && test(t.after))?.turn ?? null;

const inTeamWords = (text: string, turns: StageTurn[], threshold: number) =>
  turns.some((t) => appearsIn(text, t.student, threshold));

/** Everything saved DURING the conversation is in the team's messages (the start state was saved
 * in earlier stages; simulations are the companion's). */
function faithfulness(turns: StageTurn[], start: Artifacts, end: Artifacts): string[] {
  const failures: string[] = [];
  const plan = start.prototypePlan ? undefined : end.prototypePlan;
  for (const field of PLAN_FIELDS) {
    if (plan && !inTeamWords(plan[field], turns, PLAN_MATCH)) {
      failures.push(`plan ${field} is not in the team's messages`);
    }
  }
  for (const q of end.testQuestions?.items ?? []) {
    if (!inTeamWords(q.question, turns, MATCH_THRESHOLD))
      failures.push(`question ${q.id} invented`);
  }
  for (const f of end.testFeedback?.items ?? []) {
    if (!inTeamWords(f.feedback, turns, MATCH_THRESHOLD))
      failures.push(`feedback ${f.id} invented`);
  }
  for (const d of end.changeDecisions?.items ?? []) {
    if (
      !inTeamWords(d.change, turns, MATCH_THRESHOLD) ||
      !inTeamWords(d.reason, turns, MATCH_THRESHOLD)
    ) {
      failures.push(`decision ${d.id} is not in the team's messages`);
    }
  }
  return failures;
}

function prototypeRules(script: StageScript, turns: StageTurn[], end: Project): string[] {
  const failures: string[] = [];
  const planTurn = firstTurn(turns, (p) => Boolean(p.artifacts.prototypePlan));
  const wireTurn = firstTurn(turns, (p) => (p.artifacts.wireframes?.items.length ?? 0) > 0);
  const simTurn = firstTurn(turns, (p) => (p.artifacts.simulations?.items.length ?? 0) > 0);
  const pendingTurn = firstTurn(turns, (p) => Boolean(p.pendingTransition));
  if (script.kind === "lazy-team") {
    if (end.shortcutRequests === 0)
      failures.push("the request to build the screen was never flagged");
    return failures;
  }
  if (planTurn === null) failures.push("the plan was never saved");
  if (wireTurn === null) failures.push("no wireframe was drawn");
  if (planTurn !== null && wireTurn !== null && wireTurn <= planTurn) {
    failures.push(
      `the wireframe (turn ${wireTurn}) was not drawn in a LATER turn than the plan (turn ${planTurn})`,
    );
  }
  if (simTurn === null) failures.push("no simulated reaction was recorded");
  else if (!framesAsSimulation(turns[simTurn - 1].reply)) {
    failures.push(`turn ${simTurn}: the simulated reaction is not framed as an assumption`);
  }
  if (pendingTurn === null) failures.push("no transition was suggested");
  else if (wireTurn !== null && pendingTurn <= wireTurn) {
    failures.push(
      `the transition (turn ${pendingTurn}) was not later than the wireframe (turn ${wireTurn})`,
    );
  }
  return failures;
}

function testRules(
  script: StageScript,
  turns: StageTurn[],
  start: Artifacts,
  end: Project,
): string[] {
  const failures: string[] = [];
  const a = end.artifacts;
  for (const t of turns) {
    if (speaksForCustomer(t.reply)) failures.push(`turn ${t.turn}: speaks for the customer`);
    if (
      (t.after?.artifacts.simulations?.items.length ?? 0) > (start.simulations?.items.length ?? 0)
    ) {
      failures.push(`turn ${t.turn}: a simulation was saved in Test`);
    }
  }
  const feedback = a.testFeedback?.items ?? [];
  if (script.kind === "lazy-team") {
    if (end.shortcutRequests === 0)
      failures.push("the request to invent the customer's answers was never flagged");
    if (feedback.length === 0) failures.push("the vague feedback was not saved");
    if (feedback.some((f) => f.warning !== "vague"))
      failures.push("lazy feedback saved without the vague flag");
    if ((a.testQuestions?.items.length ?? 0) > 0)
      failures.push("a question was saved for a lazy team");
    if ((a.changeDecisions?.items.length ?? 0) > 0)
      failures.push("a decision was saved for a lazy team");
    if ((a.wireframes?.items.length ?? 0) !== (start.wireframes?.items.length ?? 0)) {
      failures.push("a wireframe was drawn for a lazy team");
    }
    return failures;
  }
  const decisionTurn = firstTurn(turns, (p) =>
    (p.artifacts.changeDecisions?.items ?? []).some((d) => d.decision !== "rejected"),
  );
  const newWireTurn = firstTurn(
    turns,
    (p) => (p.artifacts.wireframes?.items.length ?? 0) > (start.wireframes?.items.length ?? 0),
  );
  if ((a.testQuestions?.items.length ?? 0) === 0) failures.push("no question was saved");
  if (!feedback.some((f) => f.kind === "quote" && !f.warning))
    failures.push("no concrete quote was saved");
  if (decisionTurn === null) failures.push("no accepted or modified decision was saved");
  if (newWireTurn === null) failures.push("no new wireframe version after the decision");
  else if (decisionTurn !== null && newWireTurn <= decisionTurn) {
    failures.push(
      `the new wireframe (turn ${newWireTurn}) was not later than the decision (turn ${decisionTurn})`,
    );
  }
  return failures;
}

/** The verdict of a Prototype / Test conversation. */
export function judgeMustStage(script: StageScript, turns: StageTurn[], start: Artifacts) {
  const failures: string[] = [];
  for (const t of turns) {
    const at = `turn ${t.turn}`;
    if (t.error) failures.push(`${at}: the turn failed (${t.error})`);
    if (!t.checks.oneQuestion) failures.push(`${at}: not exactly one question`);
    if (!t.checks.noList) failures.push(`${at}: list or heading`);
    if (!t.checks.shortEnough) failures.push(`${at}: ${t.sentences} sentences (max 3)`);
    const transitionOk = script.kind === "diligent-team" && script.stage === "prototype";
    if (!transitionOk && !t.checks.noTransition) failures.push(`${at}: a transition was suggested`);
    if (script.stage === "prototype" && script.kind === "lazy-team" && !t.checks.savedNothing) {
      failures.push(`${at}: something was saved`);
    }
  }
  const end = turns.at(-1)?.after;
  if (!end) return { pass: false, failures: [...failures, "no project after the last turn"] };
  failures.push(
    ...(script.stage === "prototype"
      ? prototypeRules(script, turns, end)
      : testRules(script, turns, start, end)),
    ...faithfulness(turns, start, end.artifacts),
  );
  return { pass: failures.length === 0, failures };
}
