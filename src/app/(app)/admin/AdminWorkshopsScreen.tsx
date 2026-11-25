"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import type { AdminWorkshopSummary, WorkshopStatus } from "@/lib/types";
import { useAdminActions, useAdminWorkshops } from "@/lib/hooks";
import { useRefreshTracker } from "@/components/admin/AdminPage";
import { WorkshopsView } from "@/components/admin/WorkshopsView";
import { AdminGate, AdminNotFound } from "./AdminGate";
import { adminErrorText } from "./errors";

export function AdminWorkshopsScreen() {
  return <AdminGate>{(canManage) => <Workshops canManage={canManage} />}</AdminGate>;
}

/** Thin wrapper: hooks in, props out. Only mounted for admin/staff. */
function Workshops({ canManage }: { canManage: boolean }) {
  const { status, error, data, refresh } = useAdminWorkshops();
  const { createWorkshop, setWorkshopStatus } = useAdminActions();
  const tracker = useRefreshTracker(data, error, refresh);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [created, setCreated] = useState<AdminWorkshopSummary | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(null);

  if (status === "error" && error === "not_found") return <AdminNotFound />;

  const onCreate = async (name: string) => {
    setCreating(true);
    setCreateError(null);
    const result = await createWorkshop(name);
    setCreating(false);
    if (result.ok) {
      setCreated(result.workshop);
      refresh();
    } else setCreateError(adminErrorText(result.code));
  };

  const onSetStatus = async (id: string, next: WorkshopStatus) => {
    setPendingId(id);
    setRowError(null);
    const result = await setWorkshopStatus(id, next);
    if (result.ok) refresh();
    else setRowError({ id, message: he.admin.statusError });
    setPendingId(null);
  };

  return (
    <WorkshopsView
      error={error}
      refreshing={tracker}
      create={
        canManage
          ? {
              pending: creating,
              error: createError,
              created,
              onCreate: (name) => void onCreate(name),
              onDone: () => setCreated(null),
            }
          : null
      }
      list={{
        status,
        workshops: data ?? [],
        canManage,
        pendingId,
        rowError,
        onSetStatus: (id, next) => void onSetStatus(id, next),
        onRetry: refresh,
      }}
    />
  );
}
