"use client";

import { useSyncExternalStore } from "react";
import { he } from "@/i18n/he";
import { Skeleton } from "@/components/ui/Skeleton";

function partOfDay(hour: number): string {
  if (hour >= 5 && hour < 12) return he.home.morning;
  if (hour >= 12 && hour < 17) return he.home.afternoon;
  if (hour >= 17 && hour < 22) return he.home.evening;
  return he.home.night;
}

const noop = () => () => {};

/** Time-of-day greeting with the first name. The hour is read on the client only. */
export function Greeting({
  name,
  loading,
  sub = he.home.sub,
}: {
  name: string | null;
  loading?: boolean;
  sub?: string;
}) {
  const hour = useSyncExternalStore(
    noop,
    () => new Date().getHours(),
    () => -1,
  );
  if (loading || !name || hour < 0) {
    return (
      <div className="flex flex-col gap-3" aria-hidden>
        <Skeleton className="h-10 w-64 max-w-full" />
        <Skeleton className="h-5 w-48" />
      </div>
    );
  }
  const first = name.trim().split(/\s+/)[0] ?? name;
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-3xl font-bold tracking-tight text-ink text-balance sm:text-4xl">
        {he.home.greeting(partOfDay(hour), "")}
        <bdi dir="auto">{first}</bdi>
      </h1>
      <p className="text-lg text-muted">{sub}</p>
    </div>
  );
}
