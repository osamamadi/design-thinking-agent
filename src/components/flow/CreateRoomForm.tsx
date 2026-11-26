"use client";

import { useId, useState } from "react";
import { ArrowRight } from "lucide-react";
import { he } from "@/i18n/he";
import { MAX_TEAM_NAME_CHARS } from "@/lib/flow/body";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";

export interface CreateRoomFormProps {
  onSubmit: (name: string) => void;
  onBack: () => void;
  pending: boolean;
  /** Server error, already in Hebrew. */
  error: string | null;
  onEdit?: () => void;
}

/** "New room": one name field. The code is made by the server and shown on the next screen. */
export function CreateRoomForm({ onSubmit, onBack, pending, error, onEdit }: CreateRoomFormProps) {
  const id = useId();
  const [name, setName] = useState("");
  const [missing, setMissing] = useState(false);
  const message = missing ? he.team.nameRequired : error;

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        const clean = name.replace(/\s+/g, " ").trim();
        if (!clean) return setMissing(true);
        onSubmit(clean);
      }}
    >
      <button
        type="button"
        onClick={onBack}
        disabled={pending}
        className="-mb-2 -ms-2 inline-flex min-h-11 items-center gap-1.5 self-start rounded-md px-2 text-sm font-medium text-muted hover:text-ink disabled:opacity-55"
      >
        {/* "Back" points toward the inline start: right in RTL. */}
        <ArrowRight aria-hidden className="size-4 ltr:-scale-x-100" />
        {he.team.backToRooms}
      </button>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold leading-tight text-ink">{he.team.createTitle}</h1>
        <p className="text-muted">{he.team.createBody}</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-name`} className="text-sm font-semibold text-ink">
          {he.team.nameLabel}
        </label>
        <input
          id={`${id}-name`}
          dir="auto"
          autoFocus
          value={name}
          maxLength={MAX_TEAM_NAME_CHARS}
          placeholder={he.team.namePlaceholder}
          disabled={pending}
          aria-invalid={!!message || undefined}
          aria-describedby={`${id}-error`}
          onChange={(e) => {
            setName(e.target.value);
            setMissing(false);
            onEdit?.();
          }}
          className={cx(
            "min-h-12 w-full rounded-md border-2 bg-paper px-4 text-start text-base text-ink",
            "placeholder:text-faint focus:border-primary focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20",
            message ? "border-danger" : "border-line",
          )}
        />
        <p id={`${id}-error`} role="alert" className="min-h-5 text-sm text-danger">
          {message}
        </p>
      </div>
      <Button type="submit" size="lg" loading={pending} loadingLabel={he.team.creating}>
        {he.team.createSubmit}
      </Button>
    </form>
  );
}
