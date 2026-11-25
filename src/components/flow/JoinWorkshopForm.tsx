"use client";

import { useId, useState } from "react";
import { he } from "@/i18n/he";
import { Button } from "@/components/ui/Button";
import { CodeInput } from "./CodeInput";
import { JOIN_CODE_LENGTH } from "./routes";

export interface JoinWorkshopFormProps {
  onSubmit: (code: string) => void;
  pending: boolean;
  /** Server error, already in Hebrew; cleared by the parent when the code changes. */
  error: string | null;
  onEdit?: () => void;
}

export function JoinWorkshopForm({ onSubmit, pending, error, onEdit }: JoinWorkshopFormProps) {
  const id = useId();
  const [code, setCode] = useState("");
  const [short, setShort] = useState(false);
  const message = short ? he.join.incomplete(JOIN_CODE_LENGTH) : error;

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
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
          invalid={!!message}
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
        <p id={`${id}-error`} role="alert" className="min-h-5 text-center text-sm text-danger">
          {message}
        </p>
      </div>
      <Button type="submit" size="lg" loading={pending} loadingLabel={he.join.joining}>
        {he.join.submit}
      </Button>
    </form>
  );
}
