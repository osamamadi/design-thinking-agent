"use client";

import { useEffect, useId, useRef, useState } from "react";
import { he } from "@/i18n/he";
import { Button } from "@/components/ui/Button";
import { PasswordField, passwordMessage } from "@/components/team/PasswordField";
import { LockoutNote, useLockout, type Lockout } from "./Lockout";

export interface RoomPasswordEntryProps {
  roomName: string;
  pending: boolean;
  /** Another room's request is running. */
  busy: boolean;
  /** Server answer for this room, already in Hebrew. */
  error: string | null;
  /** Too many wrong passwords: one lock for every room of the workshop. */
  lockout: Lockout | null;
  onSubmit: (password: string) => void;
  onEdit: () => void;
  onCancel: () => void;
}

/** Opens under a room row: its password (show / hide), the answer, enter / cancel. */
export function RoomPasswordEntry(props: RoomPasswordEntryProps) {
  const { roomName, pending, busy, error, lockout, onSubmit, onEdit, onCancel } = props;
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState("");
  const [tried, setTried] = useState(false);
  const left = useLockout(lockout);
  const locked = left > 0;

  useEffect(() => input.current?.focus(), []);

  return (
    <form
      noValidate
      aria-label={he.team.enterTitle(roomName)}
      className="flex flex-col gap-3 px-4 pb-5 pt-1 sm:ps-17"
      onSubmit={(e) => {
        e.preventDefault();
        if (locked || pending) return;
        setTried(true);
        if (passwordMessage(password, true)) return input.current?.focus();
        onSubmit(password);
      }}
    >
      <div className="w-full sm:max-w-sm">
        <PasswordField
          ref={input}
          id={`${id}-password`}
          label={he.password.label}
          value={password}
          disabled={pending}
          checkShort={tried}
          // While locked the countdown speaks instead of the last "wrong password".
          error={locked ? null : error}
          hints={[he.team.passwordHint]}
          describedBy={`${id}-lock`}
          onChange={(v) => {
            setPassword(v);
            onEdit();
          }}
        />
      </div>
      {lockout && (
        <div id={`${id}-lock`} className="[&>p]:justify-start">
          <LockoutNote lockout={lockout} left={left} />
        </div>
      )}
      <div className="flex gap-2 sm:max-w-sm">
        <Button
          type="submit"
          size="lg"
          className="flex-1 sm:flex-none"
          loading={pending}
          disabled={locked || busy}
          loadingLabel={he.team.entering}
        >
          {he.team.enterSubmit}
        </Button>
        <Button type="button" size="lg" variant="ghost" disabled={pending} onClick={onCancel}>
          {he.team.cancel}
        </Button>
      </div>
    </form>
  );
}
