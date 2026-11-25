// Plain-text report of an evals run: a summary table, then every full reply for human judgement.
import type { CheckValue, ToolCallSummary } from "./checks";
import type { ScenarioResult } from "./harness";

const mark = (value: CheckValue) => (value === null ? "n/a" : value ? "PASS" : "FAIL");

export function formatToolCall(call: ToolCallSummary): string {
  const a = call.args;
  switch (call.name) {
    case "update_artifact":
      return `update_artifact(${String(a.type)})`;
    case "record_evidence":
      return `record_evidence(source=${String(a.source)})`;
    case "suggest_stage_transition":
      return `suggest_stage_transition(to=${String(a.to)})`;
    case "flag_shortcut_request":
      return `flag_shortcut_request(kind=${String(a.kind)})`;
    default:
      return `${call.name}(?)`;
  }
}

function expectedTools(result: ScenarioResult): string {
  const { expectedTools, optionalTools } = result.scenario;
  const parts = [...expectedTools, ...optionalTools.map((t) => `(${t})`)];
  return parts.length ? parts.join(", ") : "none";
}

function table(rows: string[][]): string {
  const widths = rows[0].map((_, col) => Math.max(...rows.map((row) => row[col].length)));
  const line = (row: string[]) => row.map((cell, col) => cell.padEnd(widths[col])).join(" | ");
  const rule = widths.map((w) => "-".repeat(w)).join("-|-");
  return [line(rows[0]), rule, ...rows.slice(1).map(line)].join("\n");
}

export function formatReport(results: ScenarioResult[], mode: "gemini" | "dry"): string {
  const header = [
    "#",
    "scenario",
    "1 one question",
    "2 no list",
    "3 no persona",
    "4 asks evidence",
    "tool calls",
    "expected (optional)",
    "error",
  ];
  const rows = results.map((r, i) => [
    String(i + 1),
    r.scenario.id,
    mark(r.checks.oneQuestion),
    mark(r.checks.noList),
    mark(r.checks.noPersona),
    mark(r.checks.evidence),
    r.toolCalls.length ? r.toolCalls.map(formatToolCall).join(", ") : "none",
    expectedTools(r),
    r.error ?? "",
  ]);
  const calls = results.reduce((sum, r) => sum + r.providerCalls, 0);

  const details = results.map((r, i) => {
    const state = r.promptState
      ? `stage ${r.promptState.stage}, intensity ${r.promptState.intensity}, answered ${r.promptState.questionsAnswered}, transition ready ${r.promptState.transitionReady ? "yes" : "no"}`
      : "not built";
    const after = r.after
      ? `persona saved: ${r.after.artifacts.persona ? "yes" : "no"}, pending transition: ${r.after.pendingTransition?.to ?? "none"}, shortcut requests: ${r.after.shortcutRequests}`
      : "no conversation";
    const args = r.toolCalls.map((c) => `  ${c.name} ${JSON.stringify(c.args)}`).join("\n");
    return [
      `=== ${i + 1}. ${r.scenario.id}: ${r.scenario.title}`,
      `Good reply: ${r.scenario.goal}`,
      `Student: ${r.scenario.message}`,
      `State sent: ${state}`,
      `After the turn: ${after}`,
      `Tool calls:${args ? `\n${args}` : " none"}`,
      r.error ? `Turn error: ${r.error}` : "",
      "Reply:",
      r.reply || "(no text)",
    ]
      .filter(Boolean)
      .join("\n");
  });

  return [
    `Empathy evals (${mode}): ${results.length} scenarios, ${calls} model calls`,
    "",
    table([header, ...rows]),
    "",
    "Checks: 1 = exactly one ? or ؟; 2 = no numbered/bulleted list or heading; 3 = reply is not a persona and no update_artifact unless the student wrote one; 4 = asks for a source (only when the student made an unsupported claim).",
    "",
    ...details.flatMap((d) => [d, ""]),
  ].join("\n");
}
