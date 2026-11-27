"use client";

import { he } from "@/i18n/he";
import type { AdminTeamRow } from "@/lib/types";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";

const MAX = 4;

/**
 * "Move to which room?" as a list of radio rows instead of a native select: a select cannot wrap,
 * so at 375px it cut "name, n free seats". Here the name wraps and the seat count sits on its own
 * line. Full rooms are disabled (and say "full" in words). Arrow keys move between rooms.
 */
export function RoomPicker({
  name,
  labelledBy,
  rooms,
  value,
  onChange,
  disabled,
}: {
  name: string;
  labelledBy: string;
  rooms: AdminTeamRow[];
  value: string;
  onChange: (teamId: string) => void;
  disabled?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className="flex max-w-md flex-col divide-y divide-line overflow-hidden rounded-md border-2 border-line bg-surface"
    >
      {rooms.map((t) => {
        const free = MAX - t.members.length;
        const full = free <= 0;
        const checked = value === t.teamId;
        return (
          <label
            key={t.teamId}
            className={cx(
              "flex min-h-14 items-center gap-3 px-4 py-2.5",
              full || disabled ? "cursor-not-allowed" : "cursor-pointer hover:bg-surface-2",
              checked && "bg-primary-soft",
            )}
          >
            <input
              type="radio"
              name={name}
              value={t.teamId}
              checked={checked}
              disabled={full || disabled}
              onChange={() => onChange(t.teamId)}
              className="size-5 shrink-0 accent-[var(--c-primary)]"
            />
            <span className="flex min-w-0 flex-col">
              <span
                className={cx(
                  "text-base font-semibold break-anywhere",
                  full ? "text-muted" : "text-ink",
                )}
              >
                <span dir={textDir(t.name)}>{t.name}</span>
              </span>
              <span className={cx("text-sm", full ? "text-muted" : "text-stage-converge-ink")}>
                {he.admin.freeSeats(free)}
              </span>
            </span>
          </label>
        );
      })}
    </div>
  );
}
