"use client";

import { useId } from "react";
import { he } from "@/i18n/he";
import { BigButton } from "../BigButton";
import { Lede, Title } from "../Frame";
import { CodeNote } from "./CodeNote";

export interface JoinCodeProps {
  code: string;
  onCode: (digits: string) => void;
  onSubmit: () => void;
  pending: boolean;
  /** Already in Hebrew (he.join.errors.* / he.join.incomplete). */
  error: string | null;
  length?: number;
}

/** Step 1: type the workshop code on the post-it, one big button. */
export function JoinCode({ code, onCode, onSubmit, pending, error, length = 6 }: JoinCodeProps) {
  const id = useId();
  return (
    <form
      noValidate
      className="flex flex-col gap-8"
      onSubmit={(e) => {
        e.preventDefault();
        // TODO(developer): validate length + call joinWorkshop(code) (see JoinWorkshopForm / JoinScreen).
        onSubmit();
      }}
    >
      <div className="flex flex-col gap-3">
        <Title id={`${id}-title`}>{he.join.title}</Title>
        <Lede>{he.join.body}</Lede>
      </div>

      <div className="flex flex-col gap-4 pt-3">
        <CodeNote
          id={`${id}-code`}
          label={he.join.label}
          length={length}
          value={code}
          autoFocus
          disabled={pending}
          invalid={!!error}
          describedBy={`${id}-hint ${id}-error`}
          // Mock only: keep digits. TODO(developer): normalizeCode() from components/flow/routes.
          onChange={(raw) => onCode(raw.replace(/\D/g, "").slice(0, length))}
        />
        <p id={`${id}-hint`} className="text-center text-sm text-muted">
          {he.join.hint}
        </p>
        <p id={`${id}-error`} role="alert" className="min-h-6 text-center text-base text-danger">
          {error}
        </p>
      </div>

      <BigButton type="submit" loading={pending} loadingLabel={he.join.joining} className="w-full">
        {he.join.submit}
      </BigButton>
    </form>
  );
}
