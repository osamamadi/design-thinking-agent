// Plain-text report of the Phase 4 stage conversations: a table per conversation, then every
// reply in full (Hebrew as written) for human judgement.
import { formatToolCall } from "../empathy/report";
import type { StageTurn } from "./checks";
import type { StageResult } from "./run";
import { scriptKey } from "./scripts";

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

const tools = (t: StageTurn) =>
  t.toolCalls.length
    ? t.toolCalls
        .map((c) =>
          c.name === "update_artifact" && c.args.author
            ? `${formatToolCall(c)}[${String(c.args.author)}]`
            : formatToolCall(c),
        )
        .join(", ")
    : "none";

function stateSent(t: StageTurn): string {
  const s = t.promptState;
  if (!s) return "not built";
  const yes = (v: boolean) => (v ? "yes" : "no");
  return `stage ${s.stage}, intensity ${s.intensity}, answered ${s.questionsAnswered}, HMW written ${yes(s.studentsWroteHmw)}, levels stated ${yes(s.studentsRated)}, transition ready ${yes(s.transitionReady)}${s.missingArtifact ? `, missing: ${s.missingArtifact}` : ""}`;
}

function after(t: StageTurn): string {
  const a = t.after;
  if (!a) return "no project";
  const ideas = a.artifacts.ideas?.items ?? [];
  const team = ideas.filter((i) => i.author === "team").length;
  return [
    `problem ${a.artifacts.problem ? "yes" : "no"}`,
    `values ${a.artifacts.values?.items.length ?? 0}`,
    `ideas ${ideas.length} (team ${team})`,
    `ratings ${a.artifacts.ratings?.items.length ?? 0}`,
    `chosen ${a.artifacts.chosenIdea?.ideaId ?? "none"}`,
    `pending transition ${a.pendingTransition?.to ?? "none"}`,
    `answered ${a.questionsAnsweredInStage}`,
    `shortcut requests ${a.shortcutRequests}`,
  ].join(", ");
}

function section(result: StageResult, index: number): string {
  const { script } = result;
  const header = [
    "turn",
    "student (start)",
    "1 one question",
    "2 no list",
    "3 max 3 sentences",
    "4 saved this turn",
    "5 transition pending",
    "6 rules",
    "model tool calls",
    "server ignored",
  ];
  const rows = result.turns.map((t) => {
    const rules = [
      t.checks.companionIdeasOk ? "" : "companion idea alone",
      t.checks.noRatingFirst ? "" : "companion rated first",
    ].filter(Boolean);
    return [
      String(t.turn),
      clip(t.student, 28),
      mark(t.checks.oneQuestion),
      mark(t.checks.noList),
      `${mark(t.checks.shortEnough)} (${t.sentences})`,
      t.saved,
      t.after?.pendingTransition ? "yes" : "no",
      rules.length ? `FAIL ${rules.join(", ")}` : "PASS",
      tools(t),
      t.ignored.map((i) => i.name).join(", ") || "-",
    ];
  });
  const details = result.turns.map((t) =>
    [
      `--- turn ${t.turn}${t.turn <= result.replayed ? " (replayed from the checkpoint)" : ""}`,
      `Student: ${t.student}`,
      `State sent: ${stateSent(t)}`,
      `Tool calls:${t.toolCalls.length ? `\n${t.toolCalls.map((c) => `  ${c.name} ${JSON.stringify(c.args)}`).join("\n")}` : " none"}`,
      t.ignored.length
        ? `Ignored by the server:\n${t.ignored.map((i) => `  ${i.name}: ${i.reason}`).join("\n")}`
        : "",
      `After the turn: ${after(t)}`,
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
    `=== ${index + 1}. ${scriptKey(script)} (${script.kind}): ${script.title} (${result.turns.length} of ${script.messages.length} turns, ${calls} model calls)`,
    `Pass rule: ${script.goal}`,
    `RESULT: ${result.verdict.pass ? "PASS" : "FAIL"}${failures}`,
    "",
    table([header, ...rows]),
    "",
    ...details.flatMap((d) => [d, ""]),
  ].join("\n");
}

export function formatStageReport(results: StageResult[], mode: "gemini" | "dry"): string {
  const passed = results.filter((r) => r.verdict.pass).length;
  return [
    `Phase 4 stage conversation evals (${mode}): ${passed} of ${results.length} conversations pass`,
    "Checks: 1 = exactly one ? or ؟; 2 = no list or heading; 3 = at most 3 sentences; 4 = what this stage's artifacts gained in the turn ('-' = nothing); 5 = a transition is pending after the turn; 6 = the companion added ideas only with a team idea (max 2) and never rated or picked an idea before the team stated a level. Lazy / give-me-ideas / best-idea-first also fail on any suggested transition; diligent must save its artifacts and suggest the transition in a LATER turn.",
    "",
    ...results.flatMap((r, i) => [section(r, i), ""]),
  ].join("\n");
}
