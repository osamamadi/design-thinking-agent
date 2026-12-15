"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CircleAlert } from "lucide-react";
import { he } from "@/i18n/he";
import { MAX_TEAM_NAME_CHARS } from "@/lib/flow/body";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { PasswordField, passwordMessage } from "@/components/team/PasswordField";
import { BackButton } from "./BackButton";

export interface CreateRoomFormProps {
  /** `password` is sent exactly as typed (the server trims and normalises it). */
  onSubmit: (name: string, password: string) => void;
  onBack: () => void;
  pending: boolean;
  /** Server error, already in Hebrew. */
  error: string | null;
  /**
   * Where `error` belongs: under the name (`name_taken`), under the password (`invalid_password`),
   * or under the whole form (default).
   */
  errorField?: CreateRoomErrorField;
  onEdit?: () => void;
  /** Prefills the name (dev showcase only). */
  defaultName?: string;
}

export type CreateRoomErrorField = "name" | "password" | "form";

/** "Open a new room": the team's name and the password teammates will type to enter. */
export function CreateRoomForm(props: CreateRoomFormProps) {
  const { onSubmit, onBack, pending, error, errorField = "form", onEdit } = props;
  const id = useId();
  const passwordRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(props.defaultName ?? "");
  const [password, setPassword] = useState("");
  const [tried, setTried] = useState(false);
  const missing = tried && !name.trim();
  const nameServerError = errorField === "name" ? error : null;
  const passwordServerError = errorField === "password" ? error : null;
  const formError = errorField === "form" ? error : null;
  const nameError = missing ? he.team.nameRequired : nameServerError;

  // "That name is taken": put the student back in the name field to pick another.
  useEffect(() => {
    if (nameServerError) nameRef.current?.focus();
  }, [nameServerError]);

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
      {/* Back goes to the rooms list (the old "new or join" choice screen is gone). */}
      <BackButton onClick={onBack} disabled={pending} label={he.team.backToRooms} />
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
          aria-invalid={nameError ? true : undefined}
          aria-describedby={`${id}-name-error`}
          onChange={(e) => {
            setName(e.target.value);
            onEdit?.();
          }}
          className={cx(
            "min-h-12 w-full rounded-md border-2 bg-paper px-4 text-start text-base text-ink",
            "placeholder:text-faint focus:outline-none focus-visible:ring-4",
            nameError
              ? "border-danger focus-visible:ring-danger/20"
              : "border-line focus:border-primary focus-visible:ring-primary/20",
          )}
        />
        <p
          id={`${id}-name-error`}
          role="alert"
          className={cx("flex items-start gap-1.5 text-sm text-danger", !nameError && "sr-only")}
        >
          {nameError && <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />}
          {nameError}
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
