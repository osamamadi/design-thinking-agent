"use client";

import { memo } from "react";
import { motion } from "framer-motion";
import { he } from "@/i18n/he";
import type { ChatMessage } from "@/lib/types";
import { docDir, messageIn } from "@/components/motion";
import { cx } from "@/components/ui/cx";
import { textDir } from "@/components/ui/bidi";
import { clock } from "@/components/shell/dates";
import { CompanionAvatar } from "./CompanionAvatar";
import { MarkdownBody } from "./MarkdownBody";

export interface MessageBubbleProps {
  message: ChatMessage;
  /** Rendered under the bubble (e.g. ErrorRetry for a failed message). */
  footer?: React.ReactNode;
}

/**
 * Companion: inline START (right in RTL), white card with avatar, markdown.
 * Student: inline END, a post-it tinted note, plain text (never markdown).
 */
export const MessageBubble = memo(function MessageBubble({ message, footer }: MessageBubbleProps) {
  const mine = message.role === "student";
  const meta = statusLine(message);
  return (
    <motion.li
      variants={messageIn(!mine, docDir())}
      initial="hidden"
      animate="show"
      className={cx("flex gap-3", mine ? "flex-col items-end" : "items-start")}
    >
      {!mine && <CompanionAvatar className="mt-0.5" />}
      <div
        className={cx(
          "flex min-w-0 flex-col gap-1.5",
          mine ? "max-w-[85%] items-end sm:max-w-[75%]" : "flex-1",
        )}
      >
        <span className="sr-only">{mine ? he.chat.you : he.chat.companionName}:</span>
        <div
          className={cx(
            "break-anywhere text-base",
            mine
              ? "whitespace-pre-wrap rounded-lg rounded-ee-xs bg-stage-diverge-soft px-4 py-2.5 text-ink"
              : "rounded-lg rounded-ss-xs border border-line bg-surface px-4 py-3 text-ink shadow-1",
            message.status === "failed" && "outline-2 outline-dashed outline-danger/60",
          )}
        >
          {mine ? (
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
