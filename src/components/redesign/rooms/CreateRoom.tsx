"use client";

import { useId, useState } from "react";
import { ArrowRight } from "lucide-react";
import { he } from "@/i18n/he";
import { BigButton } from "../BigButton";
import { Lede, Title } from "../Frame";
import { PasswordInput } from "./PasswordInput";

export interface CreateRoomProps {
  onBack: () => void;
  pending?: boolean;
  error?: string | null;
}

/** "New room": the team's name and the password teammates will type. One button. */
export function CreateRoom({ onBack, pending, error }: CreateRoomProps) {
  const id = useId();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  return (
    <form
      noValidate
      className="flex flex-col gap-7"
      onSubmit={(e) => {
        e.preventDefault();
        // TODO(developer): validate (name required, passwordMessage) + createRoom(name, password).
      }}
    >
      <button
        type="button"
        onClick={onBack}
        className="-ms-3 -mt-2 inline-flex min-h-11 items-center gap-2 self-start rounded-md px-3 text-base font-medium text-muted hover:text-ink"
      >
        {/* "Back" points toward the inline start: right in RTL. */}
        <ArrowRight aria-hidden className="size-5 ltr:-scale-x-100" />
        {he.team.backToRooms}
      </button>
      <div className="flex flex-col gap-3">
        <Title>{he.team.createTitle}</Title>
        <Lede>{he.team.createBody}</Lede>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-name`} className="text-base font-semibold text-ink">
          {he.team.nameLabel}
        </label>
        <input
          id={`${id}-name`}
          dir="auto"
          value={name}
          placeholder={he.team.namePlaceholder}
          onChange={(e) => setName(e.target.value)}
          className="rd-field text-start"
        />
      </div>
      <PasswordInput
        id={`${id}-pw`}
        label={he.password.label}
        value={password}
        onChange={setPassword}
        hints={[he.password.rule, he.password.shareHint]}
        disabled={pending}
      />
      <div className="flex flex-col gap-2">
        {error && (
          <p role="alert" className="text-base text-danger">
            {error}
          </p>
        )}
        <BigButton
          type="submit"
          loading={pending}
          loadingLabel={he.team.creating}
          className="w-full"
        >
          {he.team.createSubmit}
        </BigButton>
      </div>
    </form>
  );
}
