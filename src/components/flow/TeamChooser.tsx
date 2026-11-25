"use client";

import { useId, useState } from "react";
import { KeyRound, UserPlus } from "lucide-react";
import { he } from "@/i18n/he";
import { MAX_TEAM_NAME_CHARS } from "@/lib/flow/body";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { CodeInput } from "./CodeInput";
import { TEAM_CODE_LENGTH } from "./routes";

export interface TeamChooserProps {
  workshopName: string;
  onCreate: (name: string) => void;
  onJoin: (code: string) => void;
  pending: "create" | "join" | null;
  createError: string | null;
  joinError: string | null;
  /** Called when the student edits a field (the parent clears that side's server error). */
  onEdit?: (side: "create" | "join") => void;
}

/** Two equal options side by side (stacked on phones): open a team, or join one with its code. */
export function TeamChooser(props: TeamChooserProps) {
  const { workshopName, onCreate, onJoin, pending, createError, joinError, onEdit } = props;
  const id = useId();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [local, setLocal] = useState<{ create?: string; join?: string }>({});
  const createMsg = local.create ?? createError;
  const joinMsg = local.join ?? joinError;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold leading-tight text-ink">{he.team.title}</h1>
        <p className="text-muted">{he.team.body(workshopName)}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-6">
        <form
          noValidate
          aria-labelledby={`${id}-create`}
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const clean = name.replace(/\s+/g, " ").trim();
            if (!clean) return setLocal((l) => ({ ...l, create: he.team.nameRequired }));
            onCreate(clean);
          }}
        >
          <Heading id={`${id}-create`} icon={<UserPlus className="size-4" />}>
            {he.team.createTitle}
          </Heading>
          <p className="text-sm text-muted">{he.team.createBody}</p>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-name`} className="text-sm font-semibold text-ink">
              {he.team.nameLabel}
            </label>
            <input
              id={`${id}-name`}
              dir="auto"
              value={name}
              maxLength={MAX_TEAM_NAME_CHARS}
              placeholder={he.team.namePlaceholder}
              disabled={pending !== null}
              aria-invalid={!!createMsg || undefined}
              aria-describedby={`${id}-create-error`}
              onChange={(e) => {
                setName(e.target.value);
                setLocal((l) => ({ ...l, create: undefined }));
                onEdit?.("create");
              }}
              className={cx(
                "min-h-12 w-full rounded-md border-2 bg-paper px-4 text-start text-base text-ink",
                "placeholder:text-faint focus:border-primary focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20",
                createMsg ? "border-danger" : "border-line",
              )}
            />
            <p id={`${id}-create-error`} role="alert" className="min-h-5 text-sm text-danger">
              {createMsg}
            </p>
          </div>
          <Button
            type="submit"
            size="lg"
            className="mt-auto"
            disabled={pending === "join"}
            loading={pending === "create"}
            loadingLabel={he.team.creating}
          >
            {he.team.createSubmit}
          </Button>
        </form>

        <div aria-hidden className="flex items-center gap-3 md:flex-col">
          <span className="h-px flex-1 bg-line md:h-auto md:w-px" />
          <span className="text-sm font-medium text-faint">{he.team.or}</span>
          <span className="h-px flex-1 bg-line md:h-auto md:w-px" />
        </div>

        <form
          noValidate
          aria-labelledby={`${id}-join`}
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length !== TEAM_CODE_LENGTH)
              return setLocal((l) => ({ ...l, join: he.team.incomplete(TEAM_CODE_LENGTH) }));
            onJoin(code);
          }}
        >
          <Heading id={`${id}-join`} icon={<KeyRound className="size-4" />}>
            {he.team.joinTitle}
          </Heading>
          <p className="text-sm text-muted">{he.team.joinBody}</p>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-code`} className="text-sm font-semibold text-ink">
              {he.team.codeLabel}
            </label>
            <CodeInput
              id={`${id}-code`}
              length={TEAM_CODE_LENGTH}
              value={code}
              disabled={pending !== null}
              invalid={!!joinMsg}
              describedBy={`${id}-code-hint ${id}-join-error`}
              onChange={(v) => {
                setCode(v);
                setLocal((l) => ({ ...l, join: undefined }));
                onEdit?.("join");
              }}
            />
            <p id={`${id}-code-hint`} className="text-sm text-faint">
              {he.team.codeHint}
            </p>
            <p id={`${id}-join-error`} role="alert" className="min-h-5 text-sm text-danger">
              {joinMsg}
            </p>
          </div>
          <Button
            type="submit"
            size="lg"
            variant="secondary"
            className="mt-auto"
            disabled={pending === "create"}
            loading={pending === "join"}
            loadingLabel={he.team.joining}
          >
            {he.team.joinSubmit}
          </Button>
        </form>
      </div>
    </div>
  );
}

function Heading({ id, icon, children }: { id: string; icon: React.ReactNode; children: string }) {
  return (
    <h2 id={id} className="flex items-center gap-2 text-lg font-semibold text-ink">
      <span
        aria-hidden
        className="grid size-8 place-items-center rounded-sm bg-primary-soft text-primary-ink"
      >
        {icon}
      </span>
      {children}
    </h2>
  );
}
