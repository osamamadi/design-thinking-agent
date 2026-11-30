"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { he } from "@/i18n/he";
import type { Brief, BriefContent, BriefSaveInput, BriefSaveResult, LoadStatus } from "@/lib/types";
import { TopBar } from "@/components/shell/TopBar";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { BriefForm } from "./BriefForm";
import { draftKey } from "./draft-storage";
import { RealDataLabel } from "./RealDataLabel";

export interface BriefPageProps {
  status: LoadStatus;
  brief: Brief | null;
  /** `project.brief?.qualifies === true`. */
  based: boolean;
  myUid?: string | null;
  onSave: (input: BriefSaveInput) => Promise<BriefSaveResult>;
  onRetry?: () => void;
  /** With `myUid`, keys the unsaved draft kept in sessionStorage. */
  projectId?: string;
  /** /dev only: start the form with these edits. */
  initialDraft?: Partial<BriefContent>;
}

/**
 * The /brief page body. Once the form has appeared it stays mounted: a later refetch (a
 * teammate saved) must never swap it for a skeleton and drop what the user typed.
 */
export function BriefPage(props: BriefPageProps) {
  const { status, brief, based, myUid, onSave, onRetry, initialDraft, projectId } = props;
  const [shown, setShown] = useState(false);
  if (status === "ready" && !shown) setShown(true);
  const view = shown ? "ready" : status;
  const b = he.brief;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <TopBar title={b.title} />
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-3 pb-16 pt-4 sm:px-6 lg:pt-8">
          <Link
            href="/chat"
            className="-mb-2 -ms-2 inline-flex min-h-11 items-center gap-1.5 self-start rounded-md px-2 text-sm font-medium text-muted hover:text-ink"
          >
            <ArrowRight aria-hidden className="size-4 ltr:-scale-x-100" />
            {b.backToChat}
          </Link>
          <header className="flex flex-col gap-3 px-1">
            <h1 className="text-3xl font-bold tracking-tight text-ink">{b.title}</h1>
            <p className="max-w-prose text-base text-muted">{b.lede}</p>
            {view === "ready" && <RealDataLabel based={based} className="self-start" />}
          </header>

          {view === "loading" ? (
            <LoadingRegion
              label={he.common.loading}
              className="flex flex-col gap-6 rounded-lg border border-line bg-surface p-5"
            >
              <Skeleton className="h-16 rounded-md" />
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex flex-col gap-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-64 max-w-full" />
                  <Skeleton className="h-24 rounded-sm" />
                </div>
              ))}
            </LoadingRegion>
          ) : view === "error" ? (
            <ErrorState title={b.loadError} body={he.common.loadErrorHint} onRetry={onRetry} />
          ) : (
            <BriefForm
              brief={brief}
              onSave={onSave}
              myUid={myUid}
              initialDraft={initialDraft}
              storageKey={draftKey(projectId ?? "", myUid ?? "")}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/** Admins and students without a team: a short explanation and where to go instead. */
export function BriefMessage(props: { title: string; body: string; href: string; cta: string }) {
  return (
    <div className="flex h-full flex-col">
      <TopBar />
      <EmptyState
        title={props.title}
        body={props.body}
        action={
          <Link href={props.href} className={buttonClasses("secondary")}>
            {props.cta}
          </Link>
        }
      />
    </div>
  );
}
