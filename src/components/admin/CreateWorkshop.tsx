"use client";

import { useId, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { he } from "@/i18n/he";
import type { AdminWorkshopSummary } from "@/lib/types";
import { pop } from "@/components/motion";
import { Button } from "@/components/ui/Button";
import { textDir } from "@/components/ui/bidi";
import { TeamCodeNote } from "@/components/team/TeamCodeNote";

export interface CreateWorkshopProps {
  pending: boolean;
  /** Server/network error text (already mapped to Hebrew). */
  error: string | null;
  /** The workshop just created: its join code is shown big until "done". */
  created: AdminWorkshopSummary | null;
  onCreate: (name: string) => void;
  onDone: () => void;
}

/** Admin only. Name -> the generated join code on a taped post-it, ready to share. */
export function CreateWorkshop({ pending, error, created, onCreate, onDone }: CreateWorkshopProps) {
  const [name, setName] = useState("");
  const [missing, setMissing] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const ids = { label: useId(), hint: useId(), error: useId() };

  if (created) {
    return (
      <section
        aria-labelledby={ids.label}
        className="flex flex-col items-center gap-6 rounded-xl border border-line bg-surface px-4 py-8 text-center shadow-1 sm:flex-row sm:items-center sm:gap-10 sm:px-10 sm:text-start"
      >
        <motion.div variants={pop} initial="hidden" animate="show" className="w-full max-w-xs">
          <TeamCodeNote
            code={created.joinCode}
            size="lg"
            heading={he.admin.joinCode}
            copyLabels={{
              label: he.admin.copyCode,
              copied: he.admin.copied,
              failed: he.admin.copyFailed,
            }}
          />
        </motion.div>
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:items-start">
          <h2 id={ids.label} className="text-2xl font-bold text-ink">
            {he.admin.createdTitle}
          </h2>
          <p
            dir={textDir(created.name)}
            className="text-lg font-semibold text-primary-ink break-anywhere"
          >
            {created.name}
          </p>
          <p className="max-w-sm text-muted text-balance">{he.admin.createdBody}</p>
          <Button
            variant="secondary"
            onClick={() => {
              setName("");
              onDone();
            }}
          >
            {he.admin.createdDone}
          </Button>
        </div>
      </section>
    );
  }

  const shownError = missing ? he.admin.nameRequired : error;
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const value = name.trim();
        if (!value) {
          setMissing(true);
          input.current?.focus();
          return;
        }
        onCreate(value);
      }}
      className="flex flex-col gap-2 border-b border-line pb-8"
    >
      <label htmlFor={ids.label} className="text-lg font-semibold text-ink">
        {he.admin.createTitle}
      </label>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <input
            ref={input}
            id={ids.label}
            value={name}
            maxLength={80}
            dir={name ? textDir(name) : undefined}
            onChange={(e) => {
              setName(e.target.value);
              if (missing) setMissing(false);
            }}
            placeholder={he.admin.createPlaceholder}
            aria-describedby={shownError ? `${ids.error} ${ids.hint}` : ids.hint}
            aria-invalid={shownError ? true : undefined}
            className="min-h-12 w-full rounded-sm border border-line bg-surface px-3 text-base text-ink placeholder:text-faint aria-invalid:border-danger"
          />
          {shownError && (
            <p id={ids.error} role="alert" className="text-sm text-danger">
              {shownError}
            </p>
          )}
          <p id={ids.hint} className="text-sm text-faint">
            {he.admin.createHint}
          </p>
        </div>
        <Button type="submit" size="lg" loading={pending} loadingLabel={he.admin.creating}>
          <Plus aria-hidden className="size-5" />
          {he.admin.createSubmit}
        </Button>
      </div>
    </form>
  );
}
