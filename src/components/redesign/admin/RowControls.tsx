"use client";

import { ChevronDown, KeyRound, Users } from "lucide-react";
import { he } from "@/i18n/he";
import type { AdminTeamRow } from "@/lib/types";
import { cx } from "@/components/ui/cx";
import { MemberPanel, type MemberActions } from "./MemberPanel";
import { PasswordPanel } from "./PasswordPanel";

export type PanelKind = "members" | "password";
export type OpenPanel = { teamId: string; kind: PanelKind } | null;

export interface RowControlsProps {
  teams: AdminTeamRow[];
  panel: OpenPanel;
  setPanel: (p: OpenPanel) => void;
  memberActions: MemberActions;
  onResetPassword: (teamId: string, password: string) => Promise<string | null>;
}

const panelId = (t: AdminTeamRow, where: string) => `rd-panel-${where}-${t.teamId}`;
const toggleId = (t: AdminTeamRow, where: string, kind: PanelKind) =>
  `rd-toggle-${where}-${t.teamId}-${kind}`;

/**
 * The two disclosures under a team: "move and remove" and "reset password". One panel at a time
 * for the whole list (opening one closes any other). Real buttons: Enter / Space, aria-expanded.
 */
export function RowToggles({
  t,
  where,
  panel,
  setPanel,
}: {
  t: AdminTeamRow;
  where: "table" | "list";
} & Pick<RowControlsProps, "panel" | "setPanel">) {
  const isOpen = (kind: PanelKind) => panel?.teamId === t.teamId && panel.kind === kind;
  const flip = (kind: PanelKind) => setPanel(isOpen(kind) ? null : { teamId: t.teamId, kind });
  const items: { kind: PanelKind; label: string; icon: React.ReactNode }[] = [
    {
      kind: "members",
      label: he.admin.manageMembers,
      icon: <Users aria-hidden className="size-5" />,
    },
    {
      kind: "password",
      label: t.passwordSet ? he.admin.resetPassword : he.admin.setPassword,
      icon: <KeyRound aria-hidden className="size-5 rtl:-scale-x-100" />,
    },
  ];
  return (
    <div className="-ms-3 mt-2 flex flex-wrap gap-1 lg:flex-nowrap">
      {items.map(({ kind, label, icon }) => {
        const open = isOpen(kind);
        return (
          <button
            key={kind}
            id={toggleId(t, where, kind)}
            type="button"
            aria-expanded={open}
            aria-controls={panelId(t, where)}
            onClick={() => flip(kind)}
            className={cx(
              "inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3 text-base font-medium",
              open ? "bg-primary-soft text-primary-ink" : "text-primary-ink hover:bg-primary-soft",
            )}
          >
            {icon}
            {open ? (kind === "members" ? he.admin.hideMembers : he.admin.hidePassword) : label}
            <ChevronDown
              aria-hidden
              className={cx("size-4 motion-safe:transition-transform", open && "rotate-180")}
            />
          </button>
        );
      })}
    </div>
  );
}

/**
 * The open panel of row `t`, if any: an inset sheet of paper under the row. Escape (or the
 * panel's own close / cancel) closes it and puts focus back on the toggle that opened it.
 */
export function RowPanel({
  t,
  where,
  teams,
  panel,
  setPanel,
  memberActions,
  onResetPassword,
}: { t: AdminTeamRow; where: "table" | "list" } & RowControlsProps) {
  if (panel?.teamId !== t.teamId) return null;
  const close = () => {
    const back = toggleId(t, where, panel.kind);
    setPanel(null);
    window.requestAnimationFrame(() => document.getElementById(back)?.focus());
  };
  return (
    <div
      id={panelId(t, where)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.defaultPrevented) {
          e.preventDefault();
          close();
        }
      }}
      className="rounded-lg border border-line bg-paper p-4 shadow-1 sm:p-6"
    >
      {panel.kind === "members" ? (
        <MemberPanel team={t} teams={teams} actions={memberActions} />
      ) : (
        <PasswordPanel
          teamId={t.teamId}
          teamName={t.name}
          onReset={onResetPassword}
          onClose={close}
        />
      )}
    </div>
  );
}
