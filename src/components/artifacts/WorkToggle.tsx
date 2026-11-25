"use client";

import { StickyNote } from "lucide-react";
import { he } from "@/i18n/he";
import { cx } from "@/components/ui/cx";
import type { WorkPanelState } from "./useWorkPanel";

export interface WorkToggleProps {
  id?: string;
  panel: Pick<WorkPanelState, "wide" | "visible" | "unread" | "toggle">;
  sideId: string;
  sheetId: string;
}

/**
 * The one way into "our work" from the stage strip: toggles the side panel on md+, opens the
 * bottom sheet on phones. An indigo dot means something was saved while it was closed.
 */
export function WorkToggle({ id, panel, sideId, sheetId }: WorkToggleProps) {
  const a = he.artifacts;
  return (
    <button
      id={id}
      type="button"
      onClick={panel.toggle}
      aria-expanded={panel.visible}
      aria-controls={panel.wide ? sideId : sheetId}
      aria-haspopup={panel.wide ? undefined : "dialog"}
      aria-label={panel.unread ? a.openUnread : a.open}
      className="group inline-flex min-h-11 shrink-0 items-center rounded-md px-1"
    >
      <span
        className={cx(
          "inline-flex items-center gap-1.5 rounded-xs border px-2 py-1 text-xs font-medium transition-[background-color,box-shadow] group-hover:shadow-1",
          panel.visible
            ? "border-primary/30 bg-primary-soft text-primary-ink"
            : "border-line bg-surface text-ink",
        )}
      >
        <span className="relative">
          <StickyNote aria-hidden className="size-3.5" />
          {panel.unread && (
            <span
              aria-hidden
              className="absolute -end-1 -top-1 size-2 rounded-full bg-primary ring-2 ring-surface"
            />
          )}
        </span>
        {a.open}
      </span>
    </button>
  );
}
