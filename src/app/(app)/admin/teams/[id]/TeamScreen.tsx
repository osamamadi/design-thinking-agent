"use client";

import { useParams } from "next/navigation";
import { useAdminTeam } from "@/lib/hooks";
import { useRefreshTracker } from "@/components/admin/AdminPage";
import { TeamView } from "@/components/admin/TeamView";
import { AdminGate, AdminNotFound } from "../../AdminGate";

export function AdminTeamScreen() {
  const { id } = useParams<{ id: string }>();
  return (
    <AdminGate>
      <Team id={id} />
    </AdminGate>
  );
}

/** Read-only team view (admin only). */
function Team({ id }: { id: string }) {
  const { status, error, data, refresh } = useAdminTeam(id);
  const tracker = useRefreshTracker(data, error, refresh);
  if (status === "error" && error === "not_found") return <AdminNotFound />;
  return (
    <TeamView status={status} error={error} data={data} refreshing={tracker} onRetry={refresh} />
  );
}
