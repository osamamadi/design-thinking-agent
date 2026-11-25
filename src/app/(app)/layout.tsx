import { Suspense } from "react";
import { ShellSkeleton } from "@/components/shell/AppShell";
import { AppFrame } from "./AppFrame";

// AppFrame reads the pathname (active nav item) and client auth state, so it sits inside
// Suspense (cacheComponents: usePathname must not block the prerendered shell).
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AppFrame>{children}</AppFrame>
    </Suspense>
  );
}
