"use client";

import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { he } from "@/i18n/he";
import { pop } from "@/components/motion";
import { Button } from "@/components/ui/Button";
import { CodeNote } from "@/components/ui/CodeNote";
import { textDir } from "@/components/ui/bidi";

export interface RoomCreatedProps {
  teamName: string;
  /**
   * The password the student just chose, from component state only (never stored or fetched:
   * the server keeps a hash). Gone once they continue.
   */
  password: string;
  onContinue: () => void;
}

/** Right after "open room": share the password you chose, then on to the chat. */
export function RoomCreated({ teamName, password, onContinue }: RoomCreatedProps) {
  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold leading-tight text-ink">{he.team.createdTitle}</h1>
        <p
          dir={textDir(teamName)}
          className="text-xl font-semibold text-primary-ink break-anywhere"
        >
          {teamName}
        </p>
      </div>
      <p className="max-w-sm text-muted text-balance">{he.team.createdBody}</p>
      <motion.div variants={pop} initial="hidden" animate="show" className="w-full max-w-xs">
        <CodeNote
          kind="secret"
          size="lg"
          value={password}
          heading={he.team.createdCaption}
          copyLabels={{
            label: he.password.copy,
            copied: he.password.copied,
            failed: he.password.copyFailed,
          }}
        />
      </motion.div>
      <p className="max-w-sm text-sm text-faint text-balance">{he.team.createdOnce}</p>
      <Button size="lg" onClick={onContinue} className="w-full sm:w-auto">
        {he.team.continue}
        <ArrowLeft aria-hidden className="size-5 ltr:-scale-x-100" />
      </Button>
    </div>
  );
}
