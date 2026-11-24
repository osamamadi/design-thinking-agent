import { Suspense } from "react";
import { ShellSkeleton } from "@/components/shell/AppShell";
import { AppFrame } from "./AppFrame";

// AppFrame reads the pathname (active conversation) and client auth state, so it sits
// inside Suspense: with cacheComponents, /chat/[id] has an unknown param at prerender time.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AppFrame>{children}</AppFrame>
    </Suspense>
  );
}
