"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CircleAlert, RefreshCw } from "lucide-react";
import { he } from "@/i18n/he";
import type { AdminErrorCode } from "@/lib/types";
import { TopBar } from "@/components/shell/TopBar";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { ago, useNow } from "./time";

export interface AdminPageProps {
  /** Small title in the mobile top bar. */
  barTitle: string;
  /** Link back up the hierarchy (workshop list, workshop). */
  back?: { href: string; label: string };
  width?: "md" | "lg";
  children: React.ReactNode;
}

/** The scrolling column every admin view sits in (same rhythm as Settings). */
export function AdminPage({ barTitle, back, width = "lg", children }: AdminPageProps) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <TopBar title={barTitle} className="lg:hidden" />
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <div
          className={cx(
            "mx-auto flex w-full flex-col gap-8 px-4 pb-16 pt-6 sm:px-8 lg:pt-12",
            width === "md" ? "max-w-4xl" : "max-w-6xl",
          )}
        >
          {back && (
            <Link
              href={back.href}
              className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start rounded-md pe-2 text-sm font-medium text-muted hover:text-ink"
            >
              {/* "Back" points toward the inline start: right in RTL. */}
              <ArrowRight aria-hidden className="size-4 ltr:-scale-x-100" />
              {back.label}
            </Link>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

/** A failed background refresh: the old data stays, this says so. */
export function StaleBanner({ error }: { error: AdminErrorCode | null }) {
  if (!error) return null;
  return (
    <p
      role="status"
      className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-ink"
    >
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" />
      {he.admin.staleError}
    </p>
  );
}

/**
 * Remembers when `data` last changed (a successful load gives a new object) and whether a manual
 * refresh is still running. UI state only; the hook owns the fetching.
 */
export function useRefreshTracker(
  data: unknown,
  error: AdminErrorCode | null,
  refresh: () => void,
) {
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- stamp each new payload with the browser clock */
    if (data) setUpdatedAt(Date.now());
    setRefreshing(false);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [data, error]);

  useEffect(() => {
    if (!refreshing) return;
    const t = window.setTimeout(() => setRefreshing(false), 8_000);
    return () => window.clearTimeout(t);
  }, [refreshing]);

  return {
    updatedAt,
    refreshing,
    onRefresh: () => {
      setRefreshing(true);
      refresh();
    },
  };
}

export interface RefreshControlProps {
  updatedAt: number | null;
  refreshing: boolean;
  onRefresh: () => void;
  className?: string;
}

/** "Updated 2 minutes ago" + a manual refresh. Auto refresh runs in the hook every 30 s. */
export function RefreshControl({
  updatedAt,
  refreshing,
  onRefresh,
  className,
}: RefreshControlProps) {
  const now = useNow();
  const when = updatedAt && now ? ago(updatedAt, Math.max(now, updatedAt)) : "";
  return (
    <div className={cx("flex flex-wrap items-center gap-x-3 gap-y-1", className)}>
      <p className="flex flex-col text-xs text-faint" aria-live="polite">
        <span className="text-sm text-muted">
          {refreshing ? he.admin.updating : when ? he.admin.updated(when) : " "}
        </span>
        <span>{he.admin.autoRefresh}</span>
      </p>
      <Button variant="secondary" onClick={onRefresh} disabled={refreshing}>
        <RefreshCw aria-hidden className={cx("size-4", refreshing && "motion-safe:animate-spin")} />
        {he.admin.refresh}
      </Button>
    </div>
  );
}
