import { redirect } from "next/navigation";

// DISABLED (docs/DISABLED-FEATURES.md): join links (/join/<code>) are not used any more; an old
// link lands in the app. To turn it back on, restore the Suspense + <JoinLink /> page from git
// (commit 455a0e4: src/app/(flow)/join/[code]/page.tsx).
export default function JoinLinkPage() {
  redirect("/");
}