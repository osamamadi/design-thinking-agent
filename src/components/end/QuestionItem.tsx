"use client";

import { Check } from "lucide-react";
import { end } from "@/i18n/end.he";
import {
  QUESTIONNAIRE_ANSWERS,
  type QuestionnaireAnswer,
  type QuestionnaireItem,
} from "@/lib/types";
import { cx } from "@/components/ui/cx";

export interface QuestionItemProps {
  item: QuestionnaireItem;
  number: number;
  /** The two answer words exactly as the definition gives them. */
  labels: Record<QuestionnaireAnswer, string>;
  value: QuestionnaireAnswer | undefined;
  onChange: (value: QuestionnaireAnswer | undefined) => void;
  disabled?: boolean;
}

/**
 * One item: the paper's original English text first (exactly as given, never shortened), the
 * Hebrew translation directly under it, then two native radio buttons of equal weight labelled
 * with the paper's own answer words and the Hebrew beside them.
 */
export function QuestionItem({ item, number, labels, value, onChange, disabled }: QuestionItemProps) {
  const name = `q-${item.id}`;
  return (
    <li className="flex flex-col gap-3 py-5 first:pt-1">
      <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-3">
        <legend className="flex w-full gap-3">
          <span
            aria-hidden
            className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-bold text-muted tabular-nums"
          >
            {number}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span dir="ltr" lang="en" className="block text-start text-base leading-7 text-ink break-anywhere">
              {item.text}
            </span>
            <span dir="rtl" lang="he" className="block text-start text-sm leading-6 text-muted break-anywhere">
              {item.he}
            </span>
          </span>
        </legend>
        <div className="grid grid-cols-2 gap-2 ps-10">
          {QUESTIONNAIRE_ANSWERS.map((answer) => {
            const checked = value === answer;
            return (
              <label key={answer} className="relative block min-w-0">
                <input
                  type="radio"
                  name={name}
                  value={answer}
                  checked={checked}
                  onChange={() => onChange(answer)}
                  className="peer sr-only"
                />
                <span
                  className={cx(
                    "flex min-h-12 cursor-pointer flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-md border-2 px-3 py-2 text-center text-sm font-medium transition-colors",
                    "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary",
                    "peer-disabled:cursor-default peer-disabled:opacity-60",
                    checked
                      ? "border-primary bg-primary-soft text-primary-ink"
                      : "border-line bg-surface text-ink hover:border-muted/60",
                  )}
                >
                  {checked && <Check aria-hidden className="size-4 shrink-0" strokeWidth={3} />}
                  <span dir="ltr" lang="en" className="min-w-0 break-anywhere">
                    {labels[answer]}
                  </span>
                  <span lang="he" className="min-w-0 font-normal break-anywhere">
                    ({end.q.answerHe[answer]})
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        {value && !disabled && (
          <button
            type="button"
            onClick={(e) => {
              // The button disappears: keep focus in this item, on its first answer.
              e.currentTarget.closest("fieldset")?.querySelector("input")?.focus();
              onChange(undefined);
            }}
            aria-label={end.q.clearFor(number)}
            className="ms-8 inline-flex min-h-11 items-center self-start rounded-md px-2 text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            {end.q.clear}
          </button>
        )}
      </fieldset>
    </li>
  );
}

/** Items grouped by `section`, in the order each section first appears (definition order kept). */
export function groupBySection(items: readonly QuestionnaireItem[]) {
  const groups: { section: string; items: { item: QuestionnaireItem; number: number }[] }[] = [];
  items.forEach((item, i) => {
    const last = groups.at(-1);
    const entry = { item, number: i + 1 };
    if (last && last.section === item.section) last.items.push(entry);
    else groups.push({ section: item.section, items: [entry] });
  });
  return groups;
}

/** A section heading: the paper's English heading, and the Hebrew one beside it when known. */
export function SectionHeading({ section, id }: { section: string; id: string }) {
  const hebrew = Object.hasOwn(end.q.sections, section) ? end.q.sections[section] : null;
  return (
    <h3 id={id} className="flex flex-wrap items-baseline gap-x-2 border-b border-line pb-1 text-base font-semibold text-ink">
      <span dir="ltr" lang="en">
        {section}
      </span>
      {hebrew && (
        <span lang="he" className="text-sm font-medium text-muted">
          {hebrew}
        </span>
      )}
    </h3>
  );
}
