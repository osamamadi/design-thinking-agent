"use client";

import { useMemo } from "react";
import { MessageSquareOff } from "lucide-react";
import { he } from "@/i18n/he";
import type { Message, TeamMember } from "@/lib/types";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { EmptyState } from "@/components/ui/EmptyState";
import { longDate } from "@/components/shell/dates";

export interface TranscriptProps {
  messages: Message[];
  members: Pick<TeamMember, "uid" | "name" | "photoURL">[];
}

/**
 * The team chat as the students saw it, read-only: companion cards and every student as a
 * teammate note at the inline start (no "me" here). A date rule marks each new day.
 */
export function Transcript({ messages, members }: TranscriptProps) {
  const byUid = useMemo(() => new Map(members.map((m) => [m.uid, m])), [members]);
  if (messages.length === 0) {
    return (
      <EmptyState
        compact
        art={<MessageSquareOff className="size-8 text-faint" />}
        title={he.admin.transcriptEmpty}
      />
    );
  }
  return (
    <ol
      aria-label={he.chat.messagesLabel}
      className="mx-auto flex w-full max-w-measure flex-col gap-6"
    >
      {messages.map((m, i) => {
        const prev = messages[i - 1];
        const day = longDate(m.createdAt);
        const newDay = !prev || longDate(prev.createdAt) !== day;
        const member = m.authorUid ? byUid.get(m.authorUid) : undefined;
        const sameAuthor =
          !newDay &&
          prev?.role === "student" &&
          m.role === "student" &&
          prev.authorUid === m.authorUid;
        return (
          <DayAware key={m.id} day={newDay ? day : null}>
            <MessageBubble
              message={m}
              authorName={m.authorName ?? member?.name ?? he.admin.unknownMember}
              authorPhoto={member?.photoURL ?? null}
              authorSeed={m.authorUid}
              showAuthor={!sameAuthor}
            />
          </DayAware>
        );
      })}
    </ol>
  );
}

/** MessageBubble renders its own <li>; a day rule is a separate presentational <li> before it. */
function DayAware({ day, children }: { day: string | null; children: React.ReactNode }) {
  return (
    <>
      {day && (
        <li className="flex items-center gap-3 text-xs text-faint">
          <span className="h-px flex-1 bg-line" />
          {day}
          <span className="h-px flex-1 bg-line" />
        </li>
      )}
      {children}
    </>
  );
}
