"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CircleCheck } from "lucide-react";
import { he } from "@/i18n/he";
import { Button } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { PasswordField, passwordMessage } from "./PasswordField";

export interface ChangePasswordFormProps {
  /** setRoomPassword: resolves null when saved, or the Hebrew error to show. */
  onSave: (password: string) => Promise<string | null>;
  /** Cancel (before saving) and "close" (after). */
  onClose: () => void;
  /** A migrated room with no password yet: "set" wording, no "the old one stops" line. */
  first?: boolean;
  autoFocus?: boolean;
}

/**
 * New room password + the share hint, inline check, save. After saving, the new password is shown
 * once from component state (with copy) so it can be passed on; it is never read back.
 */
export function ChangePasswordForm({ onSave, onClose, first, autoFocus }: ChangePasswordFormProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLParagraphElement>(null);
  const [password, setPassword] = useState("");
  const [tried, setTried] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    if (saved) doneRef.current?.focus();
  }, [saved]);

  if (saved) {
    return (
      <div className="flex flex-col gap-3 rounded-md bg-stage-converge-soft px-3 py-3">
        <p
          ref={doneRef}
          tabIndex={-1}
          role="status"
          className="flex items-start gap-2 text-sm text-ink focus:outline-none"
        >
          <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-stage-converge-ink" />
          {he.team.passwordSaved}
        </p>
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted">{he.team.passwordSavedCaption}</span>
          <p
            dir="auto"
            className="select-all text-start text-lg font-bold text-ink whitespace-pre-wrap break-anywhere"
          >
            <bdi>{saved}</bdi>
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <CopyButton
            value={saved}
            label={he.password.copy}
            copiedLabel={he.password.copied}
            failedLabel={he.password.copyFailed}
          />
          <Button variant="ghost" onClick={onClose}>
            {he.team.passwordDone}
          </Button>
        </div>
      </div>
    );
  }

  const save = async () => {
    setTried(true);
    if (passwordMessage(password, true)) return input.current?.focus();
    setPending(true);
    setError(null);
    const message = await onSave(password);
    setPending(false);
    if (message) {
      setError(message);
      input.current?.focus();
    } else setSaved(password.trim());
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!pending) void save();
      }}
    >
      <PasswordField
        ref={input}
        id={`${id}-new`}
        size="md"
        label={first ? he.password.label : he.password.newLabel}
        value={password}
        disabled={pending}
        autoFocus={autoFocus}
        checkShort={tried}
        error={error}
        hints={[he.password.rule, he.password.shareHint, ...(first ? [] : [he.team.changeNote])]}
        onChange={(v) => {
          setPassword(v);
          setError(null);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending} loadingLabel={he.team.passwordSaving}>
          {error ? he.common.retry : he.team.passwordSave}
        </Button>
        <Button variant="ghost" disabled={pending} onClick={onClose}>
          {he.team.cancel}
        </Button>
      </div>
    </form>
  );
}
