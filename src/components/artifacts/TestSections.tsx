import { createElement } from "react";
import { Check, Eye, PencilLine, Quote, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { pt } from "@/i18n/prototype.he";
import type {
  ChangeDecision,
  ChangeDecisionKind,
  TestFeedbackItem,
  TestQuestion,
} from "@/lib/types";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";

/** Questions for the real customer, in the order the team will ask them. */
export function QuestionsBody({ items }: { items: readonly TestQuestion[] }) {
  return (
    <ol className="flex flex-col gap-2">
      {items.map((q, i) => (
        <li key={q.id} className="flex gap-3 rounded-md bg-stage-test-soft px-3 py-2.5">
          <span
            aria-hidden
            className="grid size-6 shrink-0 place-items-center rounded-full border-2 border-stage-test-ink text-xs font-bold text-stage-test-ink"
          >
            {i + 1}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p dir={textDir(q.question)} className="text-start text-sm leading-6 text-ink break-anywhere">
              {q.question.trim()}
            </p>
            {(q.stakeholder || q.authorName) && (
              <p className="text-xs text-muted break-anywhere">
                {[q.stakeholder && pt.questions.to(q.stakeholder), q.authorName && pt.questions.by(q.authorName)]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

/**
 * Real feedback as the team reported it: a quote gets a quote mark, an observation an eye.
 * Vague feedback is saved anyway, with a chip and the line that asks for more detail.
 */
export function FeedbackBody({ items }: { items: readonly TestFeedbackItem[] }) {
  const f = pt.feedback;
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item, i) => {
        const icon = item.kind === "quote" ? Quote : Eye;
        const vague = item.warning === "vague";
        return (
          <li
            key={item.id}
            className={cx(
              "flex flex-col gap-2 rounded-md border bg-surface px-3 py-3 shadow-1",
              vague ? "border-stage-define-ink/50" : "border-line",
            )}
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className="font-semibold text-ink">{f.number(i + 1)}</span>
              <span className="inline-flex items-center gap-1 rounded-xs bg-surface-2 px-1.5 py-0.5 text-muted">
                {createElement(icon, { "aria-hidden": true, className: "size-3.5" })}
                {f.kind[item.kind]}
              </span>
              {vague && (
                <span className="inline-flex items-center gap-1 rounded-xs bg-stage-define-soft px-1.5 py-0.5 font-semibold text-stage-define-ink">
                  <TriangleAlert aria-hidden className="size-3.5" />
                  {f.vague}
                </span>
              )}
            </div>
            <p
              dir={textDir(item.feedback)}
              className={cx(
                "text-start text-sm leading-6 text-ink break-anywhere whitespace-pre-line",
                item.kind === "quote" && "border-s-2 border-stage-test ps-3",
              )}
            >
              {item.feedback.trim()}
            </p>
            <p dir={textDir(item.stakeholder)} className="text-start text-xs text-muted break-anywhere">
              {f.from(item.stakeholder)}
            </p>
            {vague && <p className="text-sm font-medium text-stage-define-ink">{f.vagueHint}</p>}
          </li>
        );
      })}
    </ul>
  );
}

const DECISION_LOOK: Record<ChangeDecisionKind, { icon: LucideIcon; tone: string }> = {
  accepted: { icon: Check, tone: "bg-stage-converge-soft text-stage-converge-ink" },
  rejected: { icon: X, tone: "bg-surface-2 text-muted" },
  modified: { icon: PencilLine, tone: "bg-stage-diverge-soft text-stage-diverge-ink" },
};

/** What the team decided to change after the feedback, and why (its own words). */
export function DecisionsBody({
  items,
  feedbackNumbers,
}: {
  items: readonly ChangeDecision[];
  feedbackNumbers: ReadonlyMap<string, number>;
}) {
  const d = pt.decisions;
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => {
        const look = DECISION_LOOK[item.decision];
        const n = feedbackNumbers.get(item.feedbackId);
        return (
          <li key={item.id} className="flex flex-col gap-2 border-s-2 border-line ps-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span
                className={cx(
                  "inline-flex items-center gap-1 rounded-xs px-1.5 py-0.5 font-semibold",
                  look.tone,
                )}
              >
                {createElement(look.icon, { "aria-hidden": true, className: "size-3.5" })}
                {d.kind[item.decision]}
              </span>
              <span className="text-muted">{n ? d.after(n) : d.afterMissing}</span>
            </div>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
              <dt className="text-faint">{d.change}</dt>
              <dd dir={textDir(item.change)} className="text-start text-ink break-anywhere">
                {item.change.trim()}
              </dd>
              <dt className="text-faint">{d.reason}</dt>
              <dd dir={textDir(item.reason)} className="text-start text-ink break-anywhere">
                {item.reason.trim()}
              </dd>
            </dl>
          </li>
        );
      })}
    </ul>
  );
}
