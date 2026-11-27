import { he } from "@/i18n/he";
import type { ChatMessage } from "@/lib/types";
import { MarkdownBody } from "@/components/chat/MarkdownBody";
import { clock } from "@/components/shell/dates";
import { Avatar } from "@/components/ui/Avatar";
import { CompanionAvatar } from "@/components/chat/CompanionAvatar";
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
 * Who said what reads at a glance:
 * companion = the companion's bubble icon + an index card (indigo top edge) on every message;
 * students = plain notes: me = a pale note at the inline END, a teammate = a grey note at the START.
 */
export function Bubble({ message, mine, authorName = "", authorSeed, showAuthor }: BubbleProps) {
  const student = message.role === "student";
  const name = mine ? he.chat.me : authorName || he.chat.teammate;
  const time = clock(message.createdAt);

  // The companion: on EVERY message its bubble icon + name, and an index card (indigo top edge,
  // faint indigo paper, lifted shadow). Students write on plain notes without any of those.
  if (!student)
    return (
      <li className="flex items-start gap-2.5 sm:gap-3">
        <CompanionAvatar className="mt-0.5 size-10 ring-1 ring-primary/25" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex items-baseline gap-2 px-1">
            <span className="text-sm font-bold text-primary-ink">{he.chat.companionName}</span>
            <span className="text-xs text-faint">{time}</span>
          </span>
          <div className="rd-card rounded-lg rounded-ss-xs border border-line px-4 py-4 text-ink shadow-2 sm:px-6">
            <MarkdownBody text={message.text} />
          </div>
        </div>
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
            // Flat paper, no shadow: only the companion's card is lifted off the wall.
            mine ? "rounded-ee-xs bg-stage-diverge-soft" : "rounded-ss-xs bg-surface-2",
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
