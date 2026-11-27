"use client";

import { useId, useState } from "react";
import { he } from "@/i18n/he";
import { Button } from "@/components/ui/Button";
import { CodeInput } from "./CodeInput";
import { LockoutNote, useLockout, type Lockout } from "./Lockout";
import { JOIN_CODE_LENGTH } from "./routes";

export interface JoinWorkshopFormProps {
  onSubmit: (code: string) => void;
  pending: boolean;
  /** Server error, already in Hebrew; cleared by the parent when the code changes. */
  error: string | null;
  /** Too many wrong codes: the submit waits for the countdown (the field stays editable). */
  lockout?: Lockout | null;
  onEdit?: () => void;
}

export function JoinWorkshopForm({
  onSubmit,
  pending,
  error,
  lockout = null,
  onEdit,
}: JoinWorkshopFormProps) {
  const id = useId();
  const [code, setCode] = useState("");
  const [short, setShort] = useState(false);
  const left = useLockout(lockout);
  const locked = left > 0;
  const message = short ? he.join.incomplete(JOIN_CODE_LENGTH) : error;

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (locked) return;
        if (code.length !== JOIN_CODE_LENGTH) return setShort(true);
        onSubmit(code);
      }}
    >
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold leading-tight text-ink">{he.join.title}</h1>
        <p className="text-muted">{he.join.body}</p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-code`} className="text-sm font-semibold text-ink">
          {he.join.label}
        </label>
        <CodeInput
          id={`${id}-code`}
          length={JOIN_CODE_LENGTH}
          value={code}
          autoFocus
          disabled={pending}
          invalid={!!message || locked}
          describedBy={`${id}-hint ${id}-error`}
          onChange={(v) => {
            setCode(v);
            setShort(false);
            onEdit?.();
          }}
        />
        <p id={`${id}-hint`} className="text-center text-sm text-faint">
          {he.join.hint}
        </p>
        <div id={`${id}-error`} className="min-h-5 text-center">
          {lockout && (!message || locked) ? (
            <LockoutNote lockout={lockout} left={left} />
          ) : (
            <p role="alert" className="text-sm text-danger">
              {message}
            </p>
          )}
        </div>
      </div>
      <Button
        type="submit"
        size="lg"
        loading={pending}
        disabled={locked}
        loadingLabel={he.join.joining}
      >
        {he.join.submit}
      </Button>
    </form>
  );
}
