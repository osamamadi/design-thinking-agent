"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Copy, Dices } from "lucide-react";
import { he } from "@/i18n/he";
import { generatePassword } from "@/components/admin/generate-password";
import { BigButton } from "../BigButton";
import { PasswordInput } from "../rooms/PasswordInput";
import { Confirm } from "./MemberPanel";

type Step = "edit" | "confirm" | "done";

/** "aB3dEf9h" -> ["aB3d", "Ef9h"]: the shown-once password in groups of four. */
const groups = (pw: string) => pw.match(/.{1,4}/gu) ?? [];

/**
 * Reset a room password: type one or generate one -> confirm in an inline strip -> the new
 * password is shown ONCE, large, on a taped post-it, with copy. Closing forgets it.
 * TODO(developer): Phase B keeps RoomPasswordReset's logic (passwordMessage, checkShort, focus moves).
 */
export function PasswordPanel({
  teamId,
  teamName,
  onReset,
  onClose,
}: {
  teamId: string;
  teamName: string;
  /** Resolves null when saved, or the Hebrew error (same as the real onResetPassword). */
  onReset: (teamId: string, password: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<Step>("edit");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<"no" | "ok" | "failed">("no");

  useEffect(() => {
    if (step === "confirm") confirmRef.current?.querySelector("button")?.focus();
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

  if (step === "done")
    return (
      <div
        ref={doneRef}
        tabIndex={-1}
        role="status"
        className="flex flex-col items-start gap-4 focus:outline-none"
      >
        <p className="text-base font-semibold text-ink">{he.admin.resetDone(teamName)}</p>
        {/* Groups of four that never break inside; a line can wrap only between groups, so even
            a long typed password stays readable at 375px. No spaces in the DOM: a selection or
            copy gives the password exactly. */}
        <bdi
          dir="ltr"
          className="rd-note rd-tape rd-tilt-a mt-2 flex max-w-full select-all flex-wrap gap-x-3 px-5 pb-4 pt-6 font-mono text-3xl font-bold sm:px-6 sm:text-4xl"
        >
          {groups(password.trim()).map((g, i) => (
            <span key={i} className="whitespace-pre">
              {g}
            </span>
          ))}
        </bdi>
        <p className="text-base text-muted">{he.admin.resetOnce}</p>
        {copied === "failed" && (
          <p role="alert" className="text-base text-danger">
            {he.password.copyFailed}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <BigButton
            variant="secondary"
            onClick={() => {
              // Mock: the real screen uses CopyButton (same copied / failed messages).
              const write = navigator.clipboard?.writeText(password.trim());
              if (!write) return setCopied("failed");
              write.then(
                () => setCopied("ok"),
                () => setCopied("failed"),
              );
            }}
          >
            {copied === "ok" ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied === "ok" ? he.password.copied : he.password.copy}
          </BigButton>
          <BigButton variant="ghost" onClick={onClose}>
            {he.admin.resetClose}
          </BigButton>
        </div>
      </div>
    );

  const locked = pending || step === "confirm";
  return (
    <form
      noValidate
      aria-label={he.admin.resetTitle(teamName)}
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        // TODO(developer): passwordMessage(password, true) before confirming.
        if (!password.trim()) return input.current?.focus();
        setStep("confirm");
      }}
    >
      <p className="text-sm text-muted">{he.admin.resetTitle(teamName)}</p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1 sm:max-w-md">
          <PasswordInput
            ref={input}
            id={`${id}-pw`}
            label={he.password.newLabel}
            value={password}
            visible={visible}
            onVisibleChange={setVisible}
            disabled={locked}
            error={error}
            hints={[he.password.rule, he.admin.resetHint]}
            onChange={(v) => {
              setPassword(v);
              setError(null);
            }}
          />
        </div>
        <BigButton
          variant="secondary"
          className="sm:mt-9"
          disabled={locked}
          onClick={() => {
            setPassword(generatePassword());
            setVisible(true); // a generated password is meant to be read
            setError(null);
            input.current?.focus();
          }}
        >
          <Dices aria-hidden />
          {he.admin.generate}
        </BigButton>
      </div>

      {step === "confirm" ? (
        <div
          ref={confirmRef}
          role="group"
          className="flex flex-col gap-3 rounded-md bg-surface-2 p-4"
        >
          <p className="text-base text-ink">{he.admin.resetConfirm(teamName)}</p>
          <Confirm
            doLabel={he.admin.resetDo}
            loadingLabel={he.admin.resetting}
            pending={pending}
            disabled={false}
            retry={false}
            onDo={() => void save()}
            onCancel={() => setStep("edit")}
          />
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <BigButton type="submit">{error ? he.common.retry : he.admin.resetSubmit}</BigButton>
          <BigButton variant="ghost" onClick={onClose}>
            {he.admin.cancel}
          </BigButton>
        </div>
      )}
    </form>
  );
}
