"use client";

import { memo } from "react";
import { motion } from "framer-motion";
import { he } from "@/i18n/he";
import type { ChatMessage } from "@/lib/types";
import { docDir, messageIn } from "@/components/motion";
import { Avatar } from "@/components/ui/Avatar";
import { cx } from "@/components/ui/cx";
import { textDir } from "@/components/ui/bidi";
import { clock } from "@/components/shell/dates";
import { CompanionAvatar } from "./CompanionAvatar";
import { MarkdownBody } from "./MarkdownBody";

export interface MessageBubbleProps {
  message: ChatMessage;
  /** Student message written in this browser's account. */
  mine?: boolean;
  /** Student messages: who wrote it (primitives, so memo holds while tokens stream). */
  authorName?: string;
  authorPhoto?: string | null;
  /** Author uid: keeps their avatar tint the same everywhere. */
  authorSeed?: string;
  /** First message of a run by the same author: show the name + avatar row. */
  showAuthor?: boolean;
  /** Rendered under the bubble (e.g. ErrorRetry for a failed message). */
  footer?: React.ReactNode;
}

/**
 * Companion: inline START, white card with the logo avatar, markdown.
 * Mine: inline END, post-it tint. A teammate: inline START with their avatar, a sunken grey note.
 * Student text is plain (never markdown).
 */
export const MessageBubble = memo(function MessageBubble({
  message,
  mine = false,
  authorName = "",
  authorPhoto = null,
  authorSeed,
  showAuthor = true,
  footer,
}: MessageBubbleProps) {
  const student = message.role === "student";
  const other = student && !mine;
  const name = mine ? he.chat.me : authorName || he.chat.teammate;
  const meta = statusLine(message);

  return (
    <motion.li
      variants={messageIn(!mine, docDir())}
      initial="hidden"
      animate="show"
      className={cx(
        "flex gap-3",
        mine ? "flex-col items-end" : "items-start",
        student && !showAuthor && "-mt-4",
      )}
    >
      {!student && <CompanionAvatar className="mt-0.5" />}
      {other && (
        <span className="mt-0.5 w-9 shrink-0">
          {showAuthor && (
            <Avatar
              name={authorName || name}
              src={authorPhoto}
              seed={authorSeed}
              size="sm"
              className="mx-auto"
            />
          )}
        </span>
      )}
      <div
        className={cx(
          "flex min-w-0 flex-col gap-1.5",
          student ? "max-w-[85%] sm:max-w-[75%]" : "flex-1",
          mine && "items-end",
        )}
      >
        {student && showAuthor ? (
          <span className={cx("flex items-center gap-2 px-1 text-xs font-medium text-muted")}>
            <bdi>{name}</bdi>
            {mine && (
              <Avatar name={authorName || name} src={authorPhoto} seed={authorSeed} size="xs" />
            )}
          </span>
        ) : (
          <span className="sr-only">{student ? name : he.chat.companionName}:</span>
        )}
        <div
          className={cx(
            "break-anywhere text-base text-ink",
            mine &&
              "whitespace-pre-wrap rounded-lg rounded-ee-xs bg-stage-diverge-soft px-4 py-2.5",
            other && "whitespace-pre-wrap rounded-lg rounded-ss-xs bg-surface-2 px-4 py-2.5",
            !student && "rounded-lg rounded-ss-xs border border-line bg-surface px-4 py-3 shadow-1",
            message.status === "failed" && "outline-2 outline-dashed outline-danger/60",
          )}
        >
          {student ? (
            <p dir={textDir(message.text)} className="text-start">
              {message.text}
            </p>
          ) : (
            <MarkdownBody text={message.text} />
          )}
          {message.status === "streaming" && (
            <span
              aria-hidden
              className="ms-0.5 inline-block h-4 w-1.5 animate-blink rounded-full bg-primary align-middle"
            />
          )}
        </div>
        <span
          className={cx("px-1 text-xs", message.status === "failed" ? "text-danger" : "text-faint")}
        >
          {meta}
        </span>
        {footer}
      </div>
    </motion.li>
  );
});

function statusLine(m: ChatMessage): string {
  switch (m.status) {
    case "sending":
      return he.chat.sending;
    case "failed":
      return he.chat.failed;
    case "stopped":
      return `${clock(m.createdAt)}, ${he.chat.stopped}`;
    case "streaming":
      return he.chat.typing;
    default:
      return clock(m.createdAt);
  }
}
