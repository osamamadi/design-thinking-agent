"use client";

import { MotionConfig } from "framer-motion";
import { DevMockBadge } from "@/components/dev/DevMockBadge";
import { AuthProvider } from "@/lib/hooks";

/** App-wide client providers. Reduced motion follows the OS setting for every Framer animation. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>{children}</AuthProvider>
      <DevMockBadge />
    </MotionConfig>
  );
}
