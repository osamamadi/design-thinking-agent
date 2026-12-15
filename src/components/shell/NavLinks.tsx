"use client";

import Link from "next/link";
import { CircleQuestionMark, House, MessagesSquare, Settings, type LucideIcon } from "lucide-react";
import { he } from "@/i18n/he";
import { tutorial } from "@/i18n/tutorial.he";
import type { UserRole } from "@/lib/types";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { cx } from "@/components/ui/cx";

interface Item {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Also active for sub-paths (/admin/workshops/...). */
  prefix?: boolean;
}

/** Where "home" (nav item and logo) leads: the admin has no home page, only the workshops admin. */
export function homeHref(role: UserRole | null): string {
  return role === "admin" ? "/admin" : "/";
}

export function itemsFor(role: UserRole): Item[] {
  if (role === "admin") {
    // Home IS the admin page, so one item (with sub-paths) instead of two links to /admin.
    return [
      { href: homeHref(role), label: he.shell.admin, icon: House, prefix: true },
      { href: "/settings", label: he.shell.settings, icon: Settings },
    ];
  }
  return [
    // No "home" item for students: "/" redirects them to /chat (docs/simplify-contract.md).
    { href: "/chat", label: he.shell.project, icon: MessagesSquare },
    // The tutorial again (replay, nothing saved). Students only: the admin never sees it.
    { href: "/how-it-works", label: tutorial.link, icon: CircleQuestionMark },
    { href: "/settings", label: he.shell.settings, icon: Settings },
  ];
}

export interface NavLinksProps {
  /** null while the gate resolves: skeleton rows. */
  role: UserRole | null;
  pathname: string;
  /** Icon rail (collapsed desktop sidebar). */
  slim: boolean;
  onNavigate?: () => void;
}

/** Students: Home, Project, How it works, Settings. Admin: Home (= /admin), Settings. No "new chat": one project per team. */
export function NavLinks({ role, pathname, slim, onNavigate }: NavLinksProps) {
  if (!role) {
    return (
      <LoadingRegion
        label={he.common.loading}
        className={cx("flex flex-col gap-1", slim ? "items-center" : "px-3")}
      >
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className={cx("h-11 rounded-md", slim ? "w-11" : "w-full")} />
        ))}
      </LoadingRegion>
    );
  }
  return (
    <ul className={cx("flex flex-col gap-1", slim ? "items-center" : "px-3")}>
      {itemsFor(role).map(({ href, label, icon: Icon, prefix }) => {
        const active = prefix
          ? pathname === href || pathname.startsWith(`${href}/`)
          : pathname === href;
        return (
          <li key={href} className={slim ? undefined : "w-full"}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              aria-label={slim ? label : undefined}
              title={slim ? label : undefined}
              className={cx(
                "flex min-h-11 items-center gap-3 rounded-md text-sm transition-colors",
                slim ? "size-11 justify-center" : "w-full px-3",
                active
                  ? "bg-primary-soft font-semibold text-primary-ink"
                  : "text-ink hover:bg-surface-2",
              )}
            >
              <Icon aria-hidden className="size-5 shrink-0" />
              {!slim && <span className="truncate">{label}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
