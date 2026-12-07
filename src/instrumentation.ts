// Runs once when a Next.js server instance starts (before it serves requests).
// Refuses to start when a local end-to-end switch (NEXT_PUBLIC_USE_EMULATORS, DTA_SCRIPTED_MODEL)
// is set in production or against the real project (src/lib/firebase/dev-switches.ts).
import { assertDevSwitchesSafe } from "@/lib/firebase/dev-switches";

export function register(): void {
  assertDevSwitchesSafe(process.env);
}
