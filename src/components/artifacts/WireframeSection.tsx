"use client";

import { useId, useState } from "react";
import { ChevronDown, PenLine } from "lucide-react";
import { pt } from "@/i18n/prototype.he";
import type { WireframeVersion, WireframesArtifact } from "@/lib/types";
import { shortStamp } from "@/components/admin/time";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { textDir } from "@/components/ui/bidi";
import { cx } from "@/components/ui/cx";
import { SavedWireframe } from "@/components/wireframe/WireframeStates";
import { latestWireframe } from "./logic";

/** Max versions the server keeps (docs/must-list-contract.md). */
export const WIREFRAME_VERSION_CAP = 20;

export interface WireframeBodyProps {
  wireframes: WireframesArtifact;
  /** Students only: opens the label-and-order editor on the latest version. */
  onEdit?: () => void;
  /** Admin page width: the sketch gets a fixed column beside the version list. */
  wide?: boolean;
}

/** The sketch (latest by default, or a picked older version), who made it, and every version. */
export function WireframeBody({ wireframes, onEdit, wide }: WireframeBodyProps) {
  const w = pt.wireframe;
  const latest = latestWireframe(wireframes.items);
  const [picked, setPicked] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const listId = useId();
  if (!latest) return null;
  const shown = wireframes.items.find((v) => v.id === picked) ?? latest;
  const older = shown.id !== latest.id;
  const total = wireframes.items.length;
  const atCap = total >= WIREFRAME_VERSION_CAP;
  // Newest first.
  const versions = [...wireframes.items].sort((a, b) => b.number - a.number);

  return (
    <div className={cx("flex flex-col gap-3", wide && "md:grid md:grid-cols-[22rem_minmax(0,1fr)] md:items-start md:gap-6")}>
      <div className="flex min-w-0 flex-col gap-2">
        <VersionLine version={shown} total={total} />
        {older && (
          <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-sm bg-surface-2 px-3 py-2 text-sm text-ink">
            <span>{w.olderShown(shown.number, latest.number)}</span>
            <button
              type="button"
              onClick={() => setPicked(null)}
              className="min-h-11 rounded-sm font-medium text-primary-ink underline-offset-4 hover:underline"
            >
              {w.backToLatest}
            </button>
          </div>
        )}
        <div className="mx-auto w-full max-w-[22rem]">
          <SavedWireframe status="ready" data={shown.spec} />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        {onEdit && (
          <div className="flex flex-col gap-1.5">
            <Button variant="secondary" onClick={onEdit} disabled={atCap} className="self-start">
              <PenLine aria-hidden className="size-4" />
              {w.edit}
            </Button>
            <p className="text-xs text-muted">{atCap ? w.limitReached : w.editHint}</p>
          </div>
        )}
        {total > 1 && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              aria-expanded={listOpen}
              aria-controls={listId}
              onClick={() => setListOpen((o) => !o)}
              className="-ms-2 inline-flex min-h-11 items-center gap-1.5 self-start rounded-md px-2 text-sm font-medium text-ink hover:bg-surface-2"
            >
              <ChevronDown aria-hidden className={cx("size-4 transition-transform", listOpen && "rotate-180")} />
              {listOpen ? w.versionsHide : w.versions(total)}
            </button>
            <ol id={listId} hidden={!listOpen} className="flex flex-col divide-y divide-line rounded-md border border-line">
              {versions.map((v) => (
                <VersionRow
                  key={v.id}
                  version={v}
                  current={v.id === shown.id}
                  onShow={() => setPicked(v.id === latest.id ? null : v.id)}
                />
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}

function authorText(v: WireframeVersion) {
  const w = pt.wireframe;
  if (v.author === "companion") return w.byCompanion;
  return v.authorName ? w.byTeam(v.authorName) : w.byTeamNoName;
}

function VersionLine({ version, total }: { version: WireframeVersion; total: number }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
      <span className="font-semibold text-ink">{pt.wireframe.versionOf(version.number, total)}</span>
      <span>{authorText(version)}</span>
      <time dateTime={new Date(version.createdAt).toISOString()}>{shortStamp(version.createdAt)}</time>
    </p>
  );
}

function VersionRow({
  version,
  current,
  onShow,
}: {
  version: WireframeVersion;
  current: boolean;
  onShow: () => void;
}) {
  const w = pt.wireframe;
  const note = version.changeNote.trim();
  return (
    <li className={cx("flex items-start gap-3 px-3 py-2.5", current && "bg-primary-soft/50")}>
      <span
        aria-hidden
        className={cx(
          "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-xs",
          version.author === "companion" ? "border border-dashed border-primary/60 bg-surface" : "bg-note text-on-note",
        )}
      >
        {version.author === "companion" ? <Logo className="size-4!" /> : version.number}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
        <p className="flex flex-wrap gap-x-2 text-xs text-muted">
          <span className="font-semibold text-ink">{w.versionLabel(version.number)}</span>
          <bdi className="min-w-0 break-anywhere">
            {version.author === "companion" ? w.companionShort : version.authorName || w.teamShort}
          </bdi>
          <time dateTime={new Date(version.createdAt).toISOString()}>{shortStamp(version.createdAt)}</time>
        </p>
        {note && (
          <p dir={textDir(note)} className="text-start text-ink break-anywhere">
            <span className="sr-only">{w.note}: </span>
            {note}
          </p>
        )}
      </div>
      {current ? (
        <span className="shrink-0 self-center text-xs font-medium text-primary-ink">{w.showing}</span>
      ) : (
        <button
          type="button"
          onClick={onShow}
          className="min-h-11 shrink-0 self-center rounded-md px-2 text-sm font-medium text-primary-ink hover:bg-primary-soft"
        >
          {w.showShort}
          <span className="sr-only"> {w.versionLabel(version.number)}</span>
        </button>
      )}
    </li>
  );
}
