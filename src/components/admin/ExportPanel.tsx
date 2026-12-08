"use client";

import { Download, ShieldCheck } from "lucide-react";
import { he } from "@/i18n/he";
import type { ExportFile } from "@/lib/types";
import { Button } from "@/components/ui/Button";

export const EXPORT_FILES: readonly ExportFile[] = [
  "messages",
  "events",
  "participants",
  "questionnaire",
];

export interface ExportPanelProps {
  /** The file being downloaded right now. */
  pending: ExportFile | null;
  error: string | null;
  onExport: (file: ExportFile) => void;
}

/** Admin only. Four CSV downloads, with what "pseudonymised" means said plainly. */
export function ExportPanel({ pending, error, onExport }: ExportPanelProps) {
  return (
    <section
      aria-labelledby="export-title"
      className="flex flex-col gap-3 rounded-lg bg-surface-2 px-4 py-4 sm:px-5"
    >
      <h2 id="export-title" className="text-base font-semibold text-ink">
        {he.admin.exportTitle}
      </h2>
      <p className="flex max-w-2xl items-start gap-2 text-sm text-muted">
        <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-stage-converge-ink" />
        <span>{he.admin.exportNote}</span>
      </p>
      <div className="flex flex-wrap gap-2">
        {EXPORT_FILES.map((file) => {
          const label = he.admin.exportFiles[file];
          const name = `${file}.csv`;
          return (
            <Button
              key={file}
              variant="secondary"
              loading={pending === file}
              loadingLabel={he.admin.exporting}
              disabled={pending !== null && pending !== file}
              aria-label={he.admin.exportButton(label, name)}
              onClick={() => onExport(file)}
            >
              <Download aria-hidden className="size-4" />
              {label}
              <span dir="ltr" className="text-xs text-faint">
                {name}
              </span>
            </Button>
          );
        })}
      </div>
      {/* Always mounted so screen readers announce the change; says why the other buttons wait. */}
      <p role="status" aria-live="polite" className="min-h-5 text-sm text-muted">
        {pending && he.admin.exportBusy(he.admin.exportFiles[pending])}
      </p>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
