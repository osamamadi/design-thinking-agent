"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown } from "lucide-react";
import { he } from "@/i18n/he";
import type { ChatErrorCode, ChatMessage, TeamMember } from "@/lib/types";
import { fade } from "@/components/motion";
import { cx } from "@/components/ui/cx";
import { ErrorRetry } from "./ErrorRetry";
import { MessageBubble } from "./MessageBubble";
import { TypingIndicator } from "./TypingIndicator";

export interface MessageListProps {
  messages: ChatMessage[];
  /** Waiting for the first token: show the typing indicator. */
  waiting: boolean;
  error: ChatErrorCode | null;
  onRetry: () => void;
  /** Shown when there are no messages. */
  empty?: React.ReactNode;
  /** The signed-in student; local (not yet saved) messages have no author and count as theirs. */
  myUid?: string | null;
  /** Team members, for author avatars. */
  members?: TeamMember[];
}

/** Codes where retrying the same message cannot help: no retry button. */
const NO_RETRY = new Set<ChatErrorCode>(["daily_limit", "forbidden", "not_found", "workshop_closed"]);

const PIN_THRESHOLD = 96; // px from the bottom that still counts as "following"

/**
 * Follows new content only while the reader is at the bottom. Once they scroll up,
 * it stays put and offers a "jump to latest" button instead of yanking them down.
 */
export function MessageList({
  messages,
  waiting,
  error,
  onRetry,
  empty,
  myUid = null,
  members = [],
}: MessageListProps) {
  const photos = useMemo(() => new Map(members.map((m) => [m.uid, m])), [members]);
  const scroller = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const lastTop = useRef(0);
  const [showJump, setShowJump] = useState(false);

  const toBottom = useCallback((smooth: boolean) => {
    const el = scroller.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth && !reduce ? "smooth" : "auto" });
  }, []);

  // The reader moving up un-pins immediately, before the (async) scroll event lands,
  // so a token arriving mid-gesture cannot pull them back down.
  const release = () => {
    pinned.current = false;
    setShowJump(true);
  };
  const onWheel = (e: React.WheelEvent) => {
    if (e.deltaY < 0) release();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (["ArrowUp", "PageUp", "Home"].includes(e.key)) release();
  };

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < PIN_THRESHOLD;
    const movedUp = el.scrollTop < lastTop.current - 2; // our own scrolls only ever go down
    lastTop.current = el.scrollTop;
    if (atBottom) pinned.current = true;
    else if (movedUp) pinned.current = false;
    setShowJump(!pinned.current && !atBottom);
  };

  // Last message text changes on every streamed token; follow it only when pinned.
  const last = messages[messages.length - 1];
  useLayoutEffect(() => {
    if (pinned.current) toBottom(false);
  }, [messages.length, last?.text, waiting, error, toBottom]);

  // A new student message always brings the reader back down.
  useEffect(() => {
    if (last?.role === "student" && last.status === "sending") {
      pinned.current = true;
      toBottom(true);
    }
  }, [last?.id, last?.role, last?.status, toBottom]);

  const failedId = error
    ? [...messages].reverse().find((m) => m.status === "failed")?.id
    : undefined;

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scroller}
        onScroll={onScroll}
        onWheel={onWheel}
        onTouchMove={release}
        onKeyDown={onKeyDown}
        tabIndex={-1}
        className="scrollbar-thin h-full overflow-y-auto overscroll-contain"
      >
        <div className="mx-auto w-full max-w-measure px-4 pb-6 pt-6 sm:px-6">
          {messages.length === 0 && !waiting ? (
            empty
          ) : (
            <ol aria-label={he.chat.messagesLabel} className="flex flex-col gap-6">
              {messages.map((m, i) => {
                const author = m.authorUid ?? myUid;
                const prev = messages[i - 1];
                const prevAuthor = prev?.role === "student" ? (prev.authorUid ?? myUid) : undefined;
                const member = author ? photos.get(author) : undefined;
                return (
                  <MessageBubble
                    key={m.id}
                    message={m}
                    mine={m.role === "student" && author === myUid}
                    authorName={m.authorName ?? member?.name}
                    authorPhoto={member?.photoURL ?? null}
                    authorSeed={author ?? undefined}
                    showAuthor={
                      m.role !== "student" || prev?.role !== "student" || prevAuthor !== author
                    }
                    footer={
                      m.id === failedId && error ? (
                        <ErrorRetry
                          code={error}
                          onRetry={NO_RETRY.has(error) ? undefined : onRetry}
                        />
                      ) : undefined
                    }
                  />
                );
              })}
              {waiting && (
                <li>
                  <TypingIndicator />
                </li>
              )}
            </ol>
          )}
        </div>
      </div>
      <AnimatePresence>
        {showJump && (
          <motion.button
            type="button"
            variants={fade}
            initial="hidden"
            animate="show"
            exit="exit"
            onClick={() => toBottom(true)}
            className={cx(
              "absolute bottom-3 start-1/2 flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm",
              "font-medium text-ink shadow-2 rtl:translate-x-1/2 ltr:-translate-x-1/2 hover:bg-surface-2",
            )}
          >
            <ArrowDown aria-hidden className="size-4" />
            {he.chat.jumpToLatest}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
