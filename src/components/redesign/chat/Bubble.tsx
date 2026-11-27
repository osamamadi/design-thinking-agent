import { he } from "@/i18n/he";
import type { ChatMessage } from "@/lib/types";
import { MarkdownBody } from "@/components/chat/MarkdownBody";
import { clock } from "@/components/shell/dates";
import { Avatar } from "@/components/ui/Avatar";
import { Logo } from "@/components/ui/Logo";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";

export interface BubbleProps {
  message: ChatMessage;
  mine: boolean;
  authorName?: string;
  authorSeed?: string;
  /** First of a run by the same author: name + avatar. */
  showAuthor: boolean;
}

/**
 * Three kinds of paper, so who said what reads at a glance:
 * companion = a ruled index card at the inline START with the brand mark;
 * me = a pale post-it at the inline END; a teammate = a grey paper note at the START with avatar.
 */
export function Bubble({ message, mine, authorName = "", authorSeed, showAuthor }: BubbleProps) {
  const student = message.role === "student";
  const name = mine ? he.chat.me : authorName || he.chat.teammate;
  const time = clock(message.createdAt);

  if (!student)
    return (
      <li className="flex flex-col gap-2">
        <span className="flex items-center gap-2 text-sm font-semibold text-primary-ink">
          <Logo className="size-7!" />
          {he.chat.companionName}
        </span>
        <div className="rd-card rounded-lg rounded-ss-xs border border-line px-5 py-4 text-ink shadow-2 sm:px-6">
          <MarkdownBody text={message.text} />
        </div>
        <span className="px-1 text-xs text-faint">{time}</span>
      </li>
    );

  return (
    <li
      className={cx(
        "flex gap-3",
        mine ? "flex-col items-end" : "items-start",
        !showAuthor && "-mt-3",
      )}
    >
      {!mine && (
        <span className="w-9 shrink-0 pt-7">
          {showAuthor && (
            <Avatar name={authorName || name} seed={authorSeed} size="sm" className="mx-auto" />
          )}
        </span>
      )}
      <div
        className={cx(
          "flex min-w-0 max-w-[88%] flex-col gap-1.5 sm:max-w-[78%]",
          mine && "items-end",
        )}
      >
        {showAuthor ? (
          <span className="px-1 text-sm font-medium text-muted">
            <bdi>{name}</bdi>
          </span>
        ) : (
          <span className="sr-only">{name}:</span>
        )}
        <div
          className={cx(
            "whitespace-pre-wrap rounded-[6px] px-4 py-3 text-ink break-anywhere",
            mine ? "rounded-ee-xs bg-stage-diverge-soft shadow-note" : "rounded-ss-xs bg-surface-2",
          )}
        >
          <p dir={textDir(message.text)} className="text-start">
            {message.text}
          </p>
        </div>
        <span className="px-1 text-xs text-faint">{time}</span>
      </div>
    </li>
  );
}
