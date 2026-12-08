"use client";

import { useId } from "react";
import {
  ClipboardList,
  GraduationCap,
  MessageSquareWarning,
  MessagesSquare,
  Settings2,
  UserRoundX,
} from "lucide-react";
import { he } from "@/i18n/he";
import { Button } from "@/components/ui/Button";

export interface ConsentCardProps {
  /** Which choice is being saved (its button shows the spinner; both are locked). */
  saving: "agree" | "decline" | null;
  error: string | null;
  onChoose: (agreed: boolean) => void;
}

// One per point of he.consent.points, in order.
const ICONS = [
  MessagesSquare,
  UserRoundX,
  MessageSquareWarning,
  ClipboardList,
  GraduationCap,
  Settings2,
];

/**
 * The research consent screen. Both answers continue into the workshop, so the two buttons get
 * the same weight: nothing nudges the student toward "yes".
 */
export function ConsentCard({ saving, error, onChoose }: ConsentCardProps) {
  const titleId = useId();
  const locked = saving !== null;
  return (
    <div aria-labelledby={titleId} role="group" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        {/* DRAFT marker: delete this element and he.consent.draftMarker once the lecturer approves. */}
        <p className="self-start rounded-sm border border-dashed border-on-note/40 bg-note px-2 py-0.5 text-sm font-medium text-on-note">
          {he.consent.draftMarker}
        </p>
        <h1 id={titleId} className="text-2xl font-bold leading-tight text-ink text-balance">
          {he.consent.title}
        </h1>
        <p className="text-muted">{he.consent.intro}</p>
      </div>

      <ul className="flex flex-col gap-3">
        {he.consent.points.map((point, i) => {
          const Icon = ICONS[i] ?? MessagesSquare;
          return (
            <li key={point} className="flex items-start gap-3">
              <span
                aria-hidden
                className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-sm bg-primary-soft text-primary-ink"
              >
                <Icon className="size-4" />
              </span>
              <span className="pt-1 text-ink">{point}</span>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-3 border-t border-line pt-5">
        <p className="text-sm text-muted">{he.consent.choiceNote}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Button
            variant="secondary"
            size="lg"
            className="whitespace-normal! py-3 text-balance"
            onClick={() => onChoose(true)}
            disabled={locked}
            loading={saving === "agree"}
            loadingLabel={he.consent.saving}
          >
            {he.consent.agree}
          </Button>
          <Button
            variant="secondary"
            size="lg"
            className="whitespace-normal! py-3 text-balance"
            onClick={() => onChoose(false)}
            disabled={locked}
            loading={saving === "decline"}
            loadingLabel={he.consent.saving}
          >
            {he.consent.decline}
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
