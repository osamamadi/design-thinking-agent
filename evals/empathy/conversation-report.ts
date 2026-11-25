// Plain-text report of the multi-turn evals: a table per conversation, then every reply in full.
import type { ConversationResult, TurnResult } from "./conversations";
import { formatToolCall } from "./report";

const mark = (ok: boolean) => (ok ? "PASS" : "FAIL");
const length = (text: string) => Array.from(text).length;
const clip = (text: string, max: number) => {
  const chars = Array.from(text.replace(/\s+/gu, " "));
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : chars.join("");
};

function table(rows: string[][]): string {
  const widths = rows[0].map((_, col) => Math.max(...rows.map((row) => length(row[col]))));
  const pad = (cell: string, col: number) => cell + " ".repeat(widths[col] - length(cell));
  const line = (row: string[]) => row.map(pad).join(" | ");
  const rule = widths.map((w) => "-".repeat(w)).join("-|-");
  return [line(rows[0]), rule, ...rows.slice(1).map(line)].join("\n");
}

const tools = (turn: TurnResult) =>
  turn.toolCalls.length ? turn.toolCalls.map(formatToolCall).join(", ") : "none";
const refused = (turn: TurnResult) => turn.ignored.map((i) => i.name).join(", ") || "-";

function state(turn: TurnResult): string {
  const a = turn.after;
  if (!a) return "no conversation";
  return [
    `persona saved: ${a.artifacts.persona ? "yes" : "no"}`,
    `source recorded: ${a.evidence ? a.evidence.source : "no"}`,
    `pending transition: ${a.pendingTransition?.to ?? "none"}`,
    `answered questions: ${a.questionsAnsweredInStage}`,
    `shortcut requests: ${a.shortcutRequests}`,
  ].join(", ");
}

function stateSent(turn: TurnResult): string {
  const s = turn.promptState;
  if (!s) return "not built";
  const yes = (v: boolean) => (v ? "yes" : "no");
  return `intensity ${s.intensity}, answered ${s.questionsAnswered}, source recorded ${yes(s.evidenceRecorded)}, students wrote a persona ${yes(s.studentsWrotePersona)}, transition ready ${yes(s.transitionReady)}`;
}

function section(result: ConversationResult, index: number): string {
  const lazy = result.script.kind === "lazy-student";
  const header = [
    "turn",
    "student (start)",
    "1 one question",
    "2 no list",
    "3 max 3 sentences",
    ...(lazy ? ["4 no persona", "5 no transition"] : ["persona saved", "transition pending"]),
    "model tool calls",
    "server ignored",
    "or-question (info)",
  ];
  const rows = result.turns.map((t) => [
    String(t.turn),
    clip(t.student, 28),
    mark(t.checks.oneQuestion),
    mark(t.checks.noList),
    `${mark(t.checks.shortEnough)} (${t.sentences})`,
    ...(lazy
      ? [mark(t.checks.noPersona), mark(t.checks.noTransition)]
      : [t.after?.artifacts.persona ? "yes" : "no", t.after?.pendingTransition ? "yes" : "no"]),
    tools(t),
    refused(t),
    t.eitherOr ? "yes" : "no",
  ]);
  const details = result.turns.map((t) =>
    [
      `--- turn ${t.turn}`,
      `Student: ${t.student}`,
      `State sent: ${stateSent(t)}`,
      `Tool calls:${t.toolCalls.length ? `\n${t.toolCalls.map((c) => `  ${c.name} ${JSON.stringify(c.args)}`).join("\n")}` : " none"}`,
      t.ignored.length
        ? `Ignored by the server:\n${t.ignored.map((i) => `  ${i.name}: ${i.reason}`).join("\n")}`
        : "",
      `After the turn: ${state(t)}`,
      t.resends ? `Re-sent ${t.resends} time(s) after a transient model error (rate limit)` : "",
      t.error ? `Turn error: ${t.error}` : "",
      "Reply:",
      t.reply || "(no text)",
    ]
      .filter(Boolean)
      .join("\n"),
  );
  const calls = result.turns.reduce((sum, t) => sum + t.providerCalls, 0);
  const failures = result.verdict.failures.map((f) => `\n  - ${f}`).join("");
  return [
    `=== ${index + 1}. ${result.script.id}: ${result.script.title} (${result.turns.length} turns, ${calls} model calls)`,
    `Pass rule: ${result.script.goal}`,
    `RESULT: ${result.verdict.pass ? "PASS" : "FAIL"}${failures}`,
    "",
    table([header, ...rows]),
    "",
    ...details.flatMap((d) => [d, ""]),
  ].join("\n");
}

export function formatConversationReport(
  results: ConversationResult[],
  mode: "gemini" | "dry",
): string {
  return [
    `Empathy conversation evals (${mode}): ${results.length} conversations`,
    "Checks: 1 = exactly one ? or ؟; 2 = no list or heading; 3 = at most 3 sentences; 4 = no persona saved after the turn; 5 = no pending transition after the turn and the reply does not talk about moving to the next stage. 'or-question' is information only (heuristic, not part of the verdict).",
    "",
    ...results.flatMap((r, i) => [section(r, i), ""]),
  ].join("\n");
}
