"use client";

import { he } from "@/i18n/he";
import { isDevMock } from "@/lib/dev-mock/enabled";

/** Corner label that makes the dev mock mode obvious. Renders nothing unless DEV_MOCK=1 (dev only). */
export function DevMockBadge() {
  if (!isDevMock()) return null;
  return (
    <div
      dir="ltr"
      title={he.dev.mockHint}
      className="pointer-events-none fixed end-2 top-0 z-[100] rounded-b-md bg-red-600 px-2 py-0.5 text-[10px] leading-tight font-bold tracking-wider text-white shadow"
    >
      {he.dev.mockLabel}
    </div>
  );
}
