import { notFound } from "next/navigation";

// ONE guard for every /dev/* page (dev-only labs on fake data): 404 in production. The per-page
// guards stay as a second layer. src/app/dev/dev-guard.test.ts fails if a /dev page is added
// outside this folder (so outside this layout).
export default function DevLayout({ children }: LayoutProps<"/dev">) {
  if (process.env.NODE_ENV === "production") notFound();
  return children;
}
