"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { he } from "@/i18n/he";
import type { AdminResult, ExportFile, WorkshopStatus } from "@/lib/types";
import { useAdminActions, useAdminWorkshop } from "@/lib/hooks";
import { useRefreshTracker } from "@/components/admin/AdminPage";
import type { MemberActionsProps } from "@/components/admin/RoomMembers";
import { WorkshopView } from "@/components/admin/WorkshopView";
import { AdminGate, AdminNotFound } from "../../AdminGate";
import { adminErrorText } from "../../errors";

export function WorkshopScreen() {
  const { id } = useParams<{ id: string }>();
  return (
    <AdminGate>
      <Workshop id={id} />
    </AdminGate>
  );
}

function Workshop({ id }: { id: string }) {
  const { status, error, data, refresh } = useAdminWorkshop(id);
  const { downloadExport, moveMember, removeMember, resetRoomPassword, setWorkshopStatus } =
    useAdminActions();
  const [statusPending, setStatusPending] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const tracker = useRefreshTracker(data, error, refresh);
  const [exporting, setExporting] = useState<ExportFile | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [memberPending, setMemberPending] = useState<MemberActionsProps["pending"]>(null);
  const [memberError, setMemberError] = useState<MemberActionsProps["error"]>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (status === "error" && error === "not_found") return <AdminNotFound />;

  const onExport = async (file: ExportFile) => {
    setExporting(file);
    setExportError(null);
    const result = await downloadExport(id, file);
    setExporting(null);
    if (!result.ok) setExportError(he.admin.exportError);
  };

  const nameOf = (uid: string) =>
    data?.teams.flatMap((t) => t.members).find((m) => m.uid === uid)?.name ?? "";
  const teamName = (teamId: string) => data?.teams.find((t) => t.teamId === teamId)?.name ?? "";
  const runMember = async (
    uid: string,
    kind: "move" | "remove",
    request: () => Promise<AdminResult<{ deleted: boolean }>>,
    done: string,
  ) => {
    setMemberPending({ uid, kind });
    setMemberError(null);
    setNotice(null);
    const result = await request();
    setMemberPending(null);
    if (!result.ok) return setMemberError({ uid, message: adminErrorText(result.code) });
    setNotice(result.deleted ? `${done} ${he.admin.roomDeleted}` : done);
    refresh();
  };
  const memberActions: MemberActionsProps = {
    pending: memberPending,
    error: memberError,
    onReset: () => setMemberError(null),
    onMove: (teamId, uid, to) =>
      void runMember(
        uid,
        "move",
        () => moveMember(teamId, uid, to),
        he.admin.moved(nameOf(uid), teamName(to)),
      ),
    onRemove: (teamId, uid) =>
      void runMember(uid, "remove", () => removeMember(teamId, uid), he.admin.removed(nameOf(uid))),
  };

  // The password is shown once by the panel; the list refresh only updates "set / not set".
  const onResetPassword = async (teamId: string, password: string) => {
    const result = await resetRoomPassword(teamId, password);
    if (result.ok) {
      refresh();
      return null;
    }
    // On this route not_found is a room that no longer exists (non-admins never see the screen).
    if (result.code === "not_found") {
      refresh();
      return he.admin.resetGone;
    }
    return adminErrorText(result.code);
  };

  // Close / reopen (the same PATCH the workshop list used); the list refresh shows the new status.
  const onSetStatus = async (next: WorkshopStatus) => {
    setStatusPending(true);
    setStatusError(null);
    const result = await setWorkshopStatus(id, next);
    if (result.ok) refresh();
    else setStatusError(he.admin.statusError);
    setStatusPending(false);
  };

  return (
    <WorkshopView
      statusControl={{
        pending: statusPending,
        error: statusError,
        onSetStatus: (next) => void onSetStatus(next),
      }}
      status={status}
      error={error}
      data={data}
      refreshing={tracker}
      onRetry={refresh}
      memberActions={memberActions}
      onResetPassword={onResetPassword}
      notice={notice}
      exports={{ pending: exporting, error: exportError, onExport: (f) => void onExport(f) }}
    />
  );
}
