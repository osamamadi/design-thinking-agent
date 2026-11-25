"use client";

import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { he } from "@/i18n/he";
import { pop } from "@/components/motion";
import { Button } from "@/components/ui/Button";
import { textDir } from "@/components/ui/bidi";
import { TeamCodeNote } from "@/components/team/TeamCodeNote";

export interface TeamCodeRevealProps {
  teamName: string;
  /** null until the new team arrives through the listener. */
  code: string | null;
  onContinue: () => void;
}

/** Right after "open team": the code, big and copyable, then on to the project. */
export function TeamCodeReveal({ teamName, code, onContinue }: TeamCodeRevealProps) {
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
      <motion.div variants={pop} initial="hidden" animate="show" className="w-full max-w-xs">
        <TeamCodeNote code={code} size="lg" />
      </motion.div>
      <p className="max-w-sm text-muted text-balance">{he.team.createdBody}</p>
      <Button size="lg" onClick={onContinue} disabled={!code} className="w-full sm:w-auto">
        {he.team.continue}
        <ArrowLeft aria-hidden className="size-5 ltr:-scale-x-100" />
      </Button>
    </div>
  );
}
