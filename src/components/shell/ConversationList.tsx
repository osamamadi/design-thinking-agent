"use client";

import Link from "next/link";
import { he } from "@/i18n/he";
import type { Conversation, LoadStatus } from "@/lib/types";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { cx } from "@/components/ui/cx";
import { stageTone } from "@/components/gamification/stages";
import { textDir } from "@/components/ui/bidi";
import { relativeDay } from "./dates";

export interface ConversationListProps {
  conversations: Conversation[];
  status: LoadStatus;
  activeId?: string | null;
  onNavigate?: () => void;
  onRetry?: () => void;
}

/** Title + date rows. The dot at the inline start carries the conversation's current stage colour. */
export function ConversationList({
  conversations,
  status,
  activeId,
  onNavigate,
  onRetry,
}: ConversationListProps) {
  if (status === "loading") {
    return (
      <LoadingRegion label={he.common.loading} className="flex flex-col gap-1 px-2">
        {[70, 90, 55, 80].map((w) => (
          <div key={w} className="flex flex-col gap-2 px-3 py-3">
            <Skeleton className="h-3.5" />
            <Skeleton className="h-2.5 w-16" />
          </div>
        ))}
      </LoadingRegion>
    );
  }
  if (status === "error")
    return <ErrorState compact title={he.shell.conversationsError} onRetry={onRetry} />;
  if (!conversations.length)
    return <p className="px-5 py-4 text-sm text-muted">{he.shell.noConversations}</p>;

  return (
    <ul className="flex flex-col gap-0.5 px-2">
      {conversations.map((c) => {
        const active = c.id === activeId;
        return (
          <li key={c.id}>
            <Link
              href={`/chat/${c.id}`}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cx(
                "group flex min-h-11 items-start gap-3 rounded-md px-3 py-2.5 transition-colors",
                active ? "bg-primary-soft" : "hover:bg-surface-2",
              )}
            >
              <span
                aria-hidden
                className={cx("mt-2 size-2 shrink-0 rounded-full", stageTone[c.stage].fill)}
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span
                  dir={textDir(c.title)}
                  className={cx(
                    "truncate text-start text-sm",
                    active ? "font-semibold text-ink" : "text-ink",
                  )}
                >
                  {c.title || he.shell.untitled}
                </span>
                <span className="text-xs text-faint">{relativeDay(c.updatedAt)}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
