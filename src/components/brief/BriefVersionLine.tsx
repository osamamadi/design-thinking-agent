"use client";

import { he } from "@/i18n/he";
import type { Brief } from "@/lib/types";
import { ago, fullDate, useNow } from "@/components/admin/time";
import { cx } from "@/components/ui/cx";

/** "Version 3, saved by Dana, 5 minutes ago". The clock starts after mount (no Date.now in render). */
export function BriefVersionLine({
  brief,
  myUid,
  className,
}: {
  brief: Brief;
  myUid?: string | null;
  className?: string;
}) {
  const now = useNow();
  const b = he.brief;
  const who =
    myUid && brief.savedByUid === myUid
      ? b.savedByYou
      : b.savedBy(brief.savedByName || he.chat.teammate);
  return (
    <p className={cx("min-w-0 text-xs text-muted break-anywhere", className)}>
      <span className="font-semibold text-ink">{b.version(brief.versionNumber)}</span>
      {", "}
      {who}
      {", "}
      <time dateTime={new Date(brief.savedAt).toISOString()} title={fullDate(brief.savedAt)}>
        {now ? ago(brief.savedAt, now) : fullDate(brief.savedAt)}
      </time>
    </p>
  );
}
