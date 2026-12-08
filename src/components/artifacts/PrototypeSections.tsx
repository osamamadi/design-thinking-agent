import { Drama, SearchCheck } from "lucide-react";
import { pt } from "@/i18n/prototype.he";
import type { PrototypePlanArtifact, SimulatedReaction } from "@/lib/types";
import { textDir } from "@/components/ui/bidi";

const PLAN_FIELDS = ["description", "users", "task", "testGoal", "successSignal"] as const;

/** The team's plan in five labelled lines, its own words. */
export function PlanBody({ plan }: { plan: PrototypePlanArtifact }) {
  return (
    <dl className="flex flex-col gap-3 rounded-md bg-stage-prototype-soft px-4 py-3">
      {PLAN_FIELDS.map((key) => {
        const text = plan[key].trim();
        return (
          <div key={key} className="flex flex-col gap-0.5">
            <dt className="text-xs font-semibold text-stage-prototype-ink">{pt.plan[key]}</dt>
            <dd
              dir={textDir(text)}
              className="whitespace-pre-line text-start text-sm leading-6 text-ink break-anywhere"
            >
              {text || "—"}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/**
 * Imagined reactions. Never styled like feedback: a dashed outline, a hatched label strip that
 * says "Simulation" in words (not colour alone), and the "check it with the real customer" line
 * on every card, so it cannot be read as evidence even when one card is seen on its own.
 */
export function SimulationsBody({ items }: { items: readonly SimulatedReaction[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((s) => (
        <li key={s.id}>
          <SimulationCard sim={s} />
        </li>
      ))}
    </ul>
  );
}

function SimulationCard({ sim }: { sim: SimulatedReaction }) {
  const s = pt.simulation;
  return (
    <article
      aria-label={`${s.label}: ${s.who(sim.stakeholder)}`}
      className="overflow-hidden rounded-md border-2 border-dashed border-muted/60 bg-surface"
    >
      <div
        className="flex items-start gap-2 border-b-2 border-dashed border-muted/40 px-3 py-1.5"
        style={{
          backgroundImage:
            "repeating-linear-gradient(135deg, var(--c-line) 0 1px, transparent 1px 7px)",
        }}
      >
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xs bg-ink px-1.5 py-0.5 text-xs font-bold text-paper">
          <Drama aria-hidden className="size-3.5" />
          {s.label}
        </span>
        <span dir={textDir(sim.stakeholder)} className="min-w-0 break-anywhere pt-0.5 text-xs text-muted">
          {s.who(sim.stakeholder)}
        </span>
      </div>
      <div className="flex flex-col gap-2.5 px-3 py-3 text-sm">
        <p className="text-xs text-muted">{s.notEvidence}</p>
        <Line label={s.decision} text={sim.designDecision} />
        <Line label={s.reaction} text={sim.reaction} muted />
        <div className="flex gap-2 rounded-sm bg-surface-2 px-2.5 py-2">
          <SearchCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-stage-test-ink" />
          <Line label={s.check} text={sim.checkQuestion} />
        </div>
      </div>
    </article>
  );
}

function Line({ label, text, muted }: { label: string; text: string; muted?: boolean }) {
  const t = text.trim();
  return (
    <p className="flex min-w-0 flex-col gap-0.5">
      <span className="text-xs font-semibold text-faint">{label}</span>
      <span
        dir={textDir(t)}
        className={`text-start leading-6 break-anywhere ${muted ? "text-muted" : "text-ink"}`}
      >
        {t}
      </span>
    </p>
  );
}
