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
 * One item: its text exactly as given (original language, dir="auto", never shortened) and two
 * native radio buttons of equal weight labelled with the paper's own answer words.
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
          <span dir="auto" className="min-w-0 text-start text-base leading-7 text-ink break-anywhere">
            {item.text}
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
                    "flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-md border-2 px-3 py-2 text-center text-sm font-medium transition-colors",
                    "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary",
                    "peer-disabled:cursor-default peer-disabled:opacity-60",
                    checked
                      ? "border-primary bg-primary-soft text-primary-ink"
                      : "border-line bg-surface text-ink hover:border-muted/60",
                  )}
                >
                  {checked && <Check aria-hidden className="size-4 shrink-0" strokeWidth={3} />}
                  <span dir="auto" className="min-w-0 break-anywhere">
                    {labels[answer]}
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
