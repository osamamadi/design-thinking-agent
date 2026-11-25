"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { he } from "@/i18n/he";
import type { ExportFile } from "@/lib/types";
import { useAdminActions, useAdminWorkshop } from "@/lib/hooks";
import { useRefreshTracker } from "@/components/admin/AdminPage";
import { WorkshopView } from "@/components/admin/WorkshopView";
import { AdminGate, AdminNotFound } from "../../AdminGate";

export function WorkshopScreen() {
  const { id } = useParams<{ id: string }>();
  return <AdminGate>{(canManage) => <Workshop id={id} canManage={canManage} />}</AdminGate>;
}

function Workshop({ id, canManage }: { id: string; canManage: boolean }) {
  const { status, error, data, refresh } = useAdminWorkshop(id);
  const { downloadExport } = useAdminActions();
  const tracker = useRefreshTracker(data, error, refresh);
  const [exporting, setExporting] = useState<ExportFile | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  if (status === "error" && error === "not_found") return <AdminNotFound />;

  const onExport = async (file: ExportFile) => {
    setExporting(file);
    setExportError(null);
    const result = await downloadExport(id, file);
    setExporting(null);
    if (!result.ok) setExportError(he.admin.exportError);
  };

  return (
    <WorkshopView
      status={status}
      error={error}
      data={data}
      refreshing={tracker}
      onRetry={refresh}
      exports={
        canManage
          ? { pending: exporting, error: exportError, onExport: (f) => void onExport(f) }
          : null
      }
    />
  );
}
