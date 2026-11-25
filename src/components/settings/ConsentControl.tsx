"use client";

import { useId, useState } from "react";
import { he } from "@/i18n/he";
import type { ResearchConsent } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { SettingsSection } from "./SettingsSection";

export interface ConsentControlProps {
  /** null = not chosen yet. */
  consent: ResearchConsent | null;
  /** Resolves true when saved (the new value arrives through the user listener). */
  onSave: (agreed: boolean) => Promise<boolean>;
  /** Formats consent.at (client clock only). */
  formatDate: (ms: number) => string;
}

type Phase = "idle" | "saving" | "saved" | "error";

/** Current choice + a two-option radio group with an explicit save. Anchor: #consent. */
export function ConsentControl({ consent, onSave, formatDate }: ConsentControlProps) {
  const id = useId();
  const current = consent?.agreed ?? null;
  const [choice, setChoice] = useState<boolean | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const selected = choice ?? current;
  const changed = selected !== null && selected !== current;

  const save = async () => {
    if (selected === null) return;
    setPhase("saving");
    const ok = await onSave(selected);
    // Keep the pick selected: the saved value arrives through the user listener a moment later.
    setPhase(ok ? "saved" : "error");
  };

  const options = [
    { value: true, label: he.consent.agree },
    { value: false, label: he.consent.decline },
  ];

  return (
    <SettingsSection id="consent" title={he.settings.consentTitle}>
      <div className="flex flex-col gap-5">
        <div className="rounded-md bg-surface-2 px-4 py-3">
          <p className="text-sm text-muted">{he.settings.consentNow}</p>
          <p className="font-medium text-ink">
            {current === null
              ? he.settings.consentUnset
              : current
                ? he.settings.consentAgreed
                : he.settings.consentDeclined}
          </p>
          {consent && (
            <p className="text-xs text-faint">{he.settings.consentSince(formatDate(consent.at))}</p>
          )}
        </div>

        <details className="group text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium text-primary-ink">
            {he.settings.consentWhat}
          </summary>
          <ul className="flex list-disc flex-col gap-1.5 ps-5 text-muted">
            <li>{he.consent.intro}</li>
            {he.consent.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </details>

        <fieldset className="flex flex-col gap-2" disabled={phase === "saving"}>
          <legend className="mb-2 text-sm font-semibold text-ink">
            {he.settings.consentChange}
          </legend>
          {options.map((o) => (
            <label
              key={String(o.value)}
              className={cx(
                "flex min-h-12 cursor-pointer items-center gap-3 rounded-md border-2 px-4 py-2 transition-colors",
                selected === o.value
                  ? "border-primary bg-primary-soft"
                  : "border-line hover:bg-surface-2",
              )}
            >
              <input
                type="radio"
                name={`${id}-consent`}
                checked={selected === o.value}
                onChange={() => {
                  setChoice(o.value);
                  setPhase("idle");
                }}
                className="size-5 shrink-0 accent-[var(--c-primary)]"
              />
              <span className="text-ink">{o.label}</span>
            </label>
          ))}
        </fieldset>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => void save()}
            disabled={!changed}
            loading={phase === "saving"}
            loadingLabel={he.settings.consentSaving}
          >
            {he.settings.consentSave}
          </Button>
          <p
            role={phase === "error" ? "alert" : "status"}
            className={cx("text-sm", phase === "error" ? "text-danger" : "text-success")}
          >
            {phase === "saved"
              ? he.settings.consentSaved
              : phase === "error"
                ? he.settings.consentError
                : ""}
          </p>
        </div>
      </div>
    </SettingsSection>
  );
}
