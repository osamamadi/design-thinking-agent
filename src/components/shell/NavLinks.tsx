"use client";

import Link from "next/link";
import { House, MessagesSquare, Settings, ShieldCheck, type LucideIcon } from "lucide-react";
import { he } from "@/i18n/he";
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

function itemsFor(role: UserRole): Item[] {
  const staff = role === "admin" || role === "staff";
  return [
    { href: "/", label: he.shell.home, icon: House },
    ...(staff ? [] : [{ href: "/chat", label: he.shell.project, icon: MessagesSquare }]),
    { href: "/settings", label: he.shell.settings, icon: Settings },
    ...(staff ? [{ href: "/admin", label: he.shell.admin, icon: ShieldCheck, prefix: true }] : []),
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

/** Home, Project (students), Settings, Admin (staff/admin). No "new chat": one project per team. */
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
