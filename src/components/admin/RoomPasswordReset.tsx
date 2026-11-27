"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Dices, KeyRound } from "lucide-react";
import { he } from "@/i18n/he";
import { Button } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { PasswordField, passwordMessage } from "@/components/team/PasswordField";
import { generatePassword } from "./generate-password";

export interface RoomPasswordResetProps {
  teamId: string;
  teamName: string;
  /** resetRoomPassword: resolves null when saved, or the Hebrew error. */
  onReset: (teamId: string, password: string) => Promise<string | null>;
  onClose: () => void;
}

type Step = "edit" | "confirm" | "done";

/**
 * Admin: type a new room password or generate one (8 random characters, made in this browser),
 * confirm, save. The saved password is shown ONCE from component state, with copy; closing the
 * panel forgets it. Passwords are never readable afterwards, only replaceable.
 */
export function RoomPasswordReset({ teamId, teamName, onReset, onClose }: RoomPasswordResetProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const confirmBtn = useRef<HTMLButtonElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<Step>("edit");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [tried, setTried] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (step === "confirm") confirmBtn.current?.focus();
    if (step === "done") doneRef.current?.focus();
  }, [step]);

  const save = async () => {
    setPending(true);
    setError(null);
    const message = await onReset(teamId, password);
    setPending(false);
    if (!message) return setStep("done");
    setError(message);
    setStep("edit");
    window.requestAnimationFrame(() => input.current?.focus());
  };

  if (step === "done") {
    const shown = password.trim();
    return (
      <div
        ref={doneRef}
        tabIndex={-1}
        role="status"
        className="flex flex-col gap-3 rounded-md border border-line bg-surface px-4 py-4 focus:outline-none"
      >
        <p className="flex items-center gap-2 text-sm font-medium text-ink">
          <KeyRound aria-hidden className="size-4 text-stage-converge-ink rtl:-scale-x-100" />
          {he.admin.resetDone(teamName)}
        </p>
        <p
          dir="auto"
          className="select-all text-start text-3xl font-bold text-ink whitespace-pre-wrap break-anywhere"
        >
          <bdi>{shown}</bdi>
        </p>
        <p className="text-sm text-muted">{he.admin.resetOnce}</p>
        <div className="flex flex-wrap items-start gap-2">
          <CopyButton
            value={shown}
            label={he.password.copy}
            copiedLabel={he.password.copied}
            failedLabel={he.password.copyFailed}
          />
          <Button variant="ghost" onClick={onClose}>
            {he.admin.resetClose}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      aria-label={he.admin.resetTitle(teamName)}
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (passwordMessage(password, true)) return input.current?.focus();
        setStep("confirm");
      }}
    >
      <p className="text-xs text-faint">{he.admin.resetTitle(teamName)}</p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1 sm:max-w-md">
          <PasswordField
            ref={input}
            id={`${id}-pw`}
            size="md"
            label={he.password.newLabel}
            value={password}
            visible={visible}
            onVisibleChange={setVisible}
            disabled={pending || step === "confirm"}
            checkShort={tried}
            error={error}
            hints={[he.password.rule, he.admin.resetHint]}
            onChange={(v) => {
              setPassword(v);
              setError(null);
            }}
          />
        </div>
        <Button
          variant="secondary"
          className="sm:mt-6.5"
          disabled={pending || step === "confirm"}
          onClick={() => {
            setPassword(generatePassword());
            setVisible(true); // a generated password is meant to be read
            setError(null);
            input.current?.focus();
          }}
        >
          <Dices aria-hidden className="size-4" />
          {he.admin.generate}
        </Button>
      </div>

      {step === "confirm" ? (
        <div role="group" className="flex flex-col gap-2 rounded-md bg-surface-2 px-3 py-3">
          <p className="text-sm text-ink">{he.admin.resetConfirm(teamName)}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              ref={confirmBtn}
              loading={pending}
              loadingLabel={he.admin.resetting}
              onClick={() => void save()}
            >
              {he.admin.resetDo}
            </Button>
            <Button variant="ghost" disabled={pending} onClick={() => setStep("edit")}>
              {he.admin.cancel}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button type="submit">{error ? he.common.retry : he.admin.resetSubmit}</Button>
          <Button variant="ghost" onClick={onClose}>
            {he.admin.cancel}
          </Button>
        </div>
      )}
    </form>
  );
}
