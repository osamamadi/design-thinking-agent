import { he } from "@/i18n/he";
import { CompanionAvatar } from "./CompanionAvatar";

/** Shown while waiting for the first token. Dots are CSS-animated (stilled by reduced motion). */
export function TypingIndicator() {
  return (
    <div role="status" className="flex items-start gap-3">
      <CompanionAvatar />
      <div className="flex h-11 items-center gap-1.5 rounded-lg rounded-ss-xs border border-line bg-surface px-4 shadow-1">
        <span className="sr-only">{he.chat.typing}</span>
        {[0, 160, 320].map((d) => (
          <span
            key={d}
            aria-hidden
            className="size-2 animate-blink rounded-full bg-muted"
            style={{ animationDelay: `${d}ms` }}
          />
        ))}
      </div>
    </div>
  );
}
