"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { pt } from "@/i18n/prototype.he";
import type { UseWireframeActionsResult, WireframeVersion } from "@/lib/types";
import type { WireframeSpec } from "@/lib/wireframe/types";
import { trapTab } from "@/components/shell/Drawer";
import { IconButton } from "@/components/ui/IconButton";
import { WireframeEditor } from "@/components/wireframe/WireframeEditor";

export interface WireframeEditDialogProps {
  open: boolean;
  onClose: () => void;
  /** The newest saved version (live from the project listener). */
  latest: WireframeVersion | null;
  actions: UseWireframeActionsResult;
}

type Notice = { kind: "saved"; number: number } | { kind: "error"; text: string } | null;

/**
 * Full-screen editor for the latest sketch (the work panel is too narrow). It stays mounted once
 * opened, so closing and reopening keeps unsaved edits. Saving goes through `saveWireframe`;
 * a conflict loads the newer version underneath the user's edits (the editor keeps them and says
 * so), every other failure keeps the edits and explains what to do.
 */
export function WireframeEditDialog({ open, onClose, latest, actions }: WireframeEditDialogProps) {
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  if (!opened || !latest) return null;
  return createPortal(
    <DialogBody open={open} onClose={onClose} latest={latest} actions={actions} />,
    document.body,
  );
}

function DialogBody({
  open,
  onClose,
  latest,
  actions,
}: WireframeEditDialogProps & { latest: WireframeVersion }) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  // The version the edits build on: the newest one we know of (listener, save or conflict).
  const [base, setBase] = useState(latest);
  if (latest.number > base.number) setBase(latest);
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    if (!open) return;
    const returnTo = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && panel.current) trapTab(e, panel.current);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      returnTo?.focus?.();
    };
  }, [open, onClose]);

  const save = async (spec: WireframeSpec) => {
    setNotice(null);
    const result = await actions.saveWireframe(base.id, spec);
    if (result.ok) {
      setBase(result.wireframe);
      setNotice({ kind: "saved", number: result.wireframe.number });
    } else if (result.code === "conflict" && result.latest) {
      const who =
        result.latest.author === "companion"
          ? pt.wireframe.companionShort
          : result.latest.authorName || pt.wireframe.teamShort;
      setBase(result.latest);
      setNotice({ kind: "error", text: pt.wireframe.conflict(result.latest.number, who) });
    } else {
      setNotice({ kind: "error", text: pt.wireframe.errors[result.code] });
    }
  };

  return (
    <div hidden={!open} className="fixed inset-0 z-50 bg-paper">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="scrollbar-thin flex h-full flex-col overflow-y-auto outline-none"
      >
        <header className="sticky top-0 z-20 flex items-start gap-3 border-b border-line bg-surface/95 px-4 py-2 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 flex-1 flex-col pt-2">
            <h2 id={titleId} className="text-base font-semibold text-ink">
              {pt.wireframe.dialogTitle}
            </h2>
            <p className="text-xs text-muted">{pt.wireframe.closeKeeps}</p>
          </div>
          <IconButton aria-label={pt.wireframe.closeDialog} onClick={onClose}>
            <X aria-hidden />
          </IconButton>
        </header>
        <div className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 sm:px-6">
          <p role="status" className="empty:hidden mb-3 rounded-sm bg-stage-converge-soft px-3 py-2 text-sm text-stage-converge-ink">
            {notice?.kind === "saved" ? pt.wireframe.saved(notice.number) : ""}
          </p>
          <WireframeEditor
            spec={base.spec}
            onSave={(spec) => void save(spec)}
            saving={actions.saving}
            error={notice?.kind === "error" ? notice.text : undefined}
            onDiscard={() => setNotice(null)}
          />
        </div>
      </div>
    </div>
  );
}
