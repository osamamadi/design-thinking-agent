"use client";

import { Eye } from "lucide-react";
import { he } from "@/i18n/he";
import type { AdminErrorCode } from "@/lib/types";
import { AdminPage, RefreshControl, StaleBanner, type RefreshControlProps } from "./AdminPage";
import { CreateWorkshop, type CreateWorkshopProps } from "./CreateWorkshop";
import { WorkshopList, type WorkshopListProps } from "./WorkshopList";

export interface WorkshopsViewProps {
  list: WorkshopListProps;
  error: AdminErrorCode | null;
  refreshing: RefreshControlProps;
  /** null for staff: no create form, a read-only note instead. */
  create: CreateWorkshopProps | null;
}

/** /admin: create (admin), then every workshop, newest first. */
export function WorkshopsView({ list, error, refreshing, create }: WorkshopsViewProps) {
  return (
    <AdminPage barTitle={he.admin.title} width="md">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-3xl font-bold tracking-tight text-ink">{he.admin.title}</h1>
        {list.status === "ready" && <RefreshControl {...refreshing} />}
      </header>

      {create ? (
        <CreateWorkshop {...create} />
      ) : (
        <p className="flex items-start gap-2 text-sm text-muted">
          <Eye aria-hidden className="mt-0.5 size-4 shrink-0" />
          {he.admin.readOnly}
        </p>
      )}

      <StaleBanner error={list.status === "ready" ? error : null} />
      <WorkshopList {...list} />
    </AdminPage>
  );
}
