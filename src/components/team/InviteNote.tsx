import Link from "next/link";
import { KeyRound } from "lucide-react";
import { he } from "@/i18n/he";
import type { Team } from "@/lib/types";
import { cx } from "@/components/ui/cx";
import { MAX_TEAM_SIZE_UI } from "./limits";

/**
 * Home sidebar post-it: how teammates get in (pick the room, type its password), or that the room
 * is full / has no password yet, with a way to the password settings. Never shows a secret.
 */
export function InviteNote({ team, className }: { team: Team; className?: string }) {
  const full = team.members.length >= MAX_TEAM_SIZE_UI;
  const text = !team.passwordSet
    ? he.team.noPasswordNote
    : full
      ? he.team.fullNote
      : he.team.inviteNote;
  return (
    <aside
      aria-label={he.home.inviteTitle}
      className={cx(
        "relative flex flex-col gap-2 rounded-md bg-note px-5 pb-4 pt-6 text-on-note shadow-note motion-safe:rotate-[-1.5deg]",
        className,
      )}
    >
      <span
        aria-hidden
        className="absolute -top-2.5 start-1/2 h-5 w-16 rotate-[-3deg] rounded-[2px] bg-surface/70 ltr:-translate-x-1/2 rtl:translate-x-1/2"
      />
      <p className="text-sm font-semibold">{he.home.inviteTitle}</p>
      <p className="text-sm text-on-note/85 text-pretty">{text}</p>
      <Link
        href="/settings"
        className="-ms-1 inline-flex min-h-11 items-center gap-1.5 self-start rounded-sm px-1 text-sm font-semibold underline underline-offset-4"
      >
        <KeyRound aria-hidden className="size-4 rtl:-scale-x-100" />
        {!team.passwordSet ? he.team.setPassword : he.home.passwordLink}
      </Link>
    </aside>
  );
}
