"use client";

import { useMemo } from "react";
import { wf } from "@/i18n/wireframe.he";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { validateWireframe } from "@/lib/wireframe/schema";
import { WireframeView } from "./WireframeView";

/** The outline of an empty phone: shared by the loading and empty states. */
function FrameOutline({ children, dashed }: { children?: React.ReactNode; dashed?: boolean }) {
  return (
    <div
      className={
        "mx-auto flex min-h-[22rem] w-full max-w-[22rem] flex-col gap-3 rounded-xl border-2 p-4 " +
        (dashed ? "border-dashed border-line" : "border-line bg-surface")
      }
    >
      {children}
    </div>
  );
}

export function WireframeLoading() {
  return (
    <LoadingRegion label={wf.states.loading}>
      <FrameOutline>
        <Skeleton className="mx-auto h-1.5 w-14 rounded-full" />
        <Skeleton className="mt-2 h-6 w-2/3" />
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-5/6" />
        <Skeleton className="mt-2 h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="mt-auto h-10 w-full rounded-sm" />
      </FrameOutline>
    </LoadingRegion>
  );
}

export function WireframeEmpty() {
  return (
    <FrameOutline dashed>
      <EmptyState
        compact
        className="my-auto"
        title={wf.states.emptyTitle}
        body={wf.states.emptyBody}
      />
    </FrameOutline>
  );
}

export function WireframeError({ onRetry }: { onRetry?: () => void }) {
  return <ErrorState title={wf.states.errorTitle} body={wf.states.errorBody} onRetry={onRetry} />;
}

/** A saved wireframe that fails validation: never drawn, the team is told to ask again. */
export function WireframeInvalid() {
  return <ErrorState title={wf.states.invalidTitle} body={wf.states.invalidBody} />;
}

export interface SavedWireframeProps {
  status: "loading" | "ready" | "error";
  /** Raw stored data; validated here before anything is drawn. null = no wireframe yet. */
  data: unknown;
  onRetry?: () => void;
}

/**
 * Picks the right state for stored wireframe data. Phase 10 passes what it loaded; the data is
 * always re-validated, so a damaged or tampered document shows the "not valid" state.
 */
export function SavedWireframe({ status, data, onRetry }: SavedWireframeProps) {
  const result = useMemo(() => (data == null ? null : validateWireframe(data)), [data]);
  if (status === "loading") return <WireframeLoading />;
  if (status === "error") return <WireframeError onRetry={onRetry} />;
  if (!result) return <WireframeEmpty />;
  if (!result.ok) return <WireframeInvalid />;
  return <WireframeView spec={result.spec} />;
}
