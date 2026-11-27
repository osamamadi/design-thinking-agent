"use client";

import { useId, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { he } from "@/i18n/he";
import { MAX_TEAM_NAME_CHARS } from "@/lib/flow/body";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { PasswordField, passwordMessage } from "@/components/team/PasswordField";

export interface CreateRoomFormProps {
  /** `password` is sent exactly as typed (the server trims and normalises it). */
  onSubmit: (name: string, password: string) => void;
  onBack: () => void;
  pending: boolean;
  /** Server error, already in Hebrew. */
  error: string | null;
  /** `error` is about the password (`invalid_password`): shown under that field. */
  errorOnPassword?: boolean;
  onEdit?: () => void;
}

/** "New room": the team's name and the password teammates will type to enter. */
export function CreateRoomForm(props: CreateRoomFormProps) {
  const { onSubmit, onBack, pending, error, errorOnPassword, onEdit } = props;
  const id = useId();
  const passwordRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [tried, setTried] = useState(false);
  const missing = tried && !name.trim();
  // A server error about the password belongs under the password field, the rest under the form.
  const passwordServerError = errorOnPassword ? error : null;
  const formError = errorOnPassword ? null : error;

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        const clean = name.replace(/\s+/g, " ").trim();
        if (!clean) return nameRef.current?.focus();
        if (passwordMessage(password, true)) return passwordRef.current?.focus();
        onSubmit(clean, password);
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
          ref={nameRef}
          id={`${id}-name`}
          dir="auto"
          autoFocus
          value={name}
          maxLength={MAX_TEAM_NAME_CHARS}
          placeholder={he.team.namePlaceholder}
          disabled={pending}
          aria-invalid={missing || undefined}
          aria-describedby={`${id}-name-error`}
          onChange={(e) => {
            setName(e.target.value);
            onEdit?.();
          }}
          className={cx(
            "min-h-12 w-full rounded-md border-2 bg-paper px-4 text-start text-base text-ink",
            "placeholder:text-faint focus:border-primary focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20",
            missing ? "border-danger" : "border-line",
          )}
        />
        <p
          id={`${id}-name-error`}
          role="alert"
          className={cx("text-sm text-danger", !missing && "sr-only")}
        >
          {missing ? he.team.nameRequired : null}
        </p>
      </div>
      <PasswordField
        ref={passwordRef}
        id={`${id}-password`}
        label={he.password.label}
        value={password}
        disabled={pending}
        checkShort={tried}
        error={passwordServerError}
        hints={[he.password.rule, he.password.shareHint]}
        onChange={(v) => {
          setPassword(v);
          onEdit?.();
        }}
      />
      <div className="flex flex-col gap-2">
        {formError && (
          <p role="alert" className="text-sm text-danger">
            {formError}
          </p>
        )}
        <Button type="submit" size="lg" loading={pending} loadingLabel={he.team.creating}>
          {he.team.createSubmit}
        </Button>
      </div>
    </form>
  );
}
