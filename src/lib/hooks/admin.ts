"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  acceptAdmin,
  adminPaths,
  adminRequest,
  fetchExport,
  mergeTeamDetail,
  newestTime,
  type GetToken,
} from "@/lib/admin/client";
import type {
  AdminErrorCode,
  AdminResult,
  AdminTeamDetail,
  AdminWorkshopDetail,
  AdminWorkshopSummary,
  ExportFile,
  LoadStatus,
  UseAdminActionsResult,
  UseAdminResult,
  WorkshopStatus,
} from "@/lib/types";
import { useAuth, useFirebaseUser } from "./auth";

/** Admin pages refresh this often while they are mounted and the tab is visible. */
export const ADMIN_POLL_MS = 30_000;

interface Keyed<T> {
  key: string;
  status: LoadStatus;
  error: AdminErrorCode | null;
  data: T | null;
}

type Load<T> = (getToken: GetToken) => Promise<AdminResult<{ value: T }>>;

function useTokenGetter(): { uid: string | null; getToken: GetToken } {
  const user = useFirebaseUser();
  const getToken = useCallback(async () => (user ? user.getIdToken() : null), [user]);
  return { uid: user?.uid ?? null, getToken };
}

/**
 * GETs an admin resource now, every ADMIN_POLL_MS while the tab is visible, when the tab becomes
 * visible again, and on refresh(). The previous data stays visible while a refetch runs; a failed
 * background refetch keeps it too (status "ready", `error` set). `not_found` / `unauthorized`
 * always clear the data (status "error": render the 404 / sign-in screen).
 */
function useAdminResource<T>(path: string | null, load: Load<T>): UseAdminResult<T> {
  const authStatus = useAuth().status;
  const { uid, getToken } = useTokenGetter();
  const key = uid && path ? `${uid}|${path}` : null;
  const [state, setState] = useState<Keyed<T> | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    let inFlight = false;
    const run = async () => {
      if (inFlight) return;
      inFlight = true;
      const result = await load(getToken);
      inFlight = false;
      if (cancelled) return;
      setState((previous) => {
        if (result.ok) return { key, status: "ready", error: null, data: result.value };
        const kept = previous?.key === key ? previous.data : null;
        const fatal = result.code === "not_found" || result.code === "unauthorized";
        return kept !== null && !fatal
          ? { key, status: "ready", error: result.code, data: kept }
          : { key, status: "error", error: result.code, data: null };
      });
    };
    const visible = () => typeof document === "undefined" || document.visibilityState === "visible";
    void run();
    const timer = setInterval(() => {
      if (visible()) void run();
    }, ADMIN_POLL_MS);
    const onVisibility = () => {
      if (visible()) void run();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [key, tick, load, getToken]);

  const refresh = useCallback(() => setTick((n) => n + 1), []);

  if (!key) {
    return authStatus === "signed-out"
      ? { status: "error", error: "unauthorized", data: null, refresh }
      : { status: "loading", error: null, data: null, refresh };
  }
  if (state?.key !== key) return { status: "loading", error: null, data: null, refresh };
  return { status: state.status, error: state.error, data: state.data, refresh };
}

const unwrap = <T, V>(result: AdminResult<T & object>, pick: (r: T) => V) =>
  result.ok ? ({ ok: true, value: pick(result) } as const) : result;

const loadWorkshops: Load<AdminWorkshopSummary[]> = async (getToken) =>
  unwrap(
    await adminRequest(
      adminPaths.workshops(),
      { method: "GET" },
      getToken,
      acceptAdmin.workshops<AdminWorkshopSummary>,
    ),
    (r) => r.workshops,
  );

/** Every workshop, newest first (admin only). */
export function useAdminWorkshops(): UseAdminResult<AdminWorkshopSummary[]> {
  return useAdminResource(adminPaths.workshops(), loadWorkshops);
}

/** One workshop and its teams, latest activity first (admin only). */
export function useAdminWorkshop(
  id: string | null | undefined,
): UseAdminResult<AdminWorkshopDetail> {
  const path = id ? adminPaths.workshop(id) : null;
  const load = useCallback<Load<AdminWorkshopDetail>>(
    async (getToken) =>
      unwrap(
        await adminRequest(
          path ?? "",
          { method: "GET" },
          getToken,
          acceptAdmin.workshopDetail<AdminWorkshopDetail>,
        ),
        (r) => r,
      ),
    [path],
  );
  return useAdminResource(path, load);
}

/**
 * Read-only team view: conversation, stage history, persona, events (admin only). The first load
 * and `refresh()` read everything; the 30 s polls send `?since=` and merge only the newer messages
 * and events (de-duplicated by id), so a poll no longer re-reads the whole conversation.
 */
export function useAdminTeam(id: string | null | undefined): UseAdminResult<AdminTeamDetail> {
  const path = id ? adminPaths.team(id) : null;
  /** What is shown now (the base of the next incremental poll). */
  const last = useRef<{ id: string; detail: AdminTeamDetail } | null>(null);
  /** The next load reads everything again (set by refresh()). */
  const full = useRef(false);
  const load = useCallback<Load<AdminTeamDetail>>(
    async (getToken) => {
      if (!id) return { ok: false, code: "not_found" };
      const previous = !full.current && last.current?.id === id ? last.current.detail : null;
      full.current = false;
      const url = previous ? adminPaths.teamSince(id, newestTime(previous)) : adminPaths.team(id);
      const result = unwrap(
        await adminRequest(url, { method: "GET" }, getToken, acceptAdmin.teamDetail<AdminTeamDetail>),
        (r) => r,
      );
      if (!result.ok) return result;
      const detail = previous ? mergeTeamDetail(previous, result.value) : result.value;
      last.current = { id, detail };
      return { ok: true, value: detail };
    },
    [id],
  );
  const resource = useAdminResource(path, load);
  const { refresh: reload } = resource;
  const refresh = useCallback(() => {
    full.current = true;
    reload();
  }, [reload]);
  return { ...resource, refresh };
}

/** Saves a Blob through the browser (temporary object URL, revoked right after). */
function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Some browsers start the download asynchronously; revoke once it has surely started.
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/** Admin mutations and exports. Each resolves with the server result; never throws. */
export function useAdminActions(): UseAdminActionsResult {
  const { getToken } = useTokenGetter();

  const createWorkshop = useCallback(
    (name: string) =>
      adminRequest(
        adminPaths.workshops(),
        { method: "POST", body: { name } },
        getToken,
        acceptAdmin.workshop<AdminWorkshopSummary>,
      ),
    [getToken],
  );
  const setWorkshopStatus = useCallback(
    (id: string, status: WorkshopStatus) =>
      adminRequest(
        adminPaths.workshop(id),
        { method: "PATCH", body: { status } },
        getToken,
        acceptAdmin.empty,
      ),
    [getToken],
  );
  const resetRoomPassword = useCallback(
    (teamId: string, password: string) =>
      adminRequest(
        adminPaths.password(teamId),
        { method: "POST", body: { password } },
        getToken,
        acceptAdmin.empty,
      ),
    [getToken],
  );
  const moveMember = useCallback(
    (teamId: string, uid: string, toTeamId: string) =>
      adminRequest(
        adminPaths.members(teamId),
        { method: "POST", body: { action: "move", uid, toTeamId } },
        getToken,
        acceptAdmin.deleted,
      ),
    [getToken],
  );
  const removeMember = useCallback(
    (teamId: string, uid: string) =>
      adminRequest(
        adminPaths.members(teamId),
        { method: "POST", body: { action: "remove", uid } },
        getToken,
        acceptAdmin.deleted,
      ),
    [getToken],
  );
  const downloadExport = useCallback(
    async (workshopId: string, file: ExportFile): Promise<AdminResult> => {
      const result = await fetchExport(workshopId, file, getToken);
      if (!result.ok) return result;
      try {
        saveBlob(result.blob, result.fileName);
        return { ok: true };
      } catch (cause) {
        console.error("[useAdminActions] download failed", cause);
        return { ok: false, code: "unknown" };
      }
    },
    [getToken],
  );

  return useMemo(
    () => ({
      createWorkshop,
      setWorkshopStatus,
      resetRoomPassword,
      moveMember,
      removeMember,
      downloadExport,
    }),
    [
      createWorkshop,
      setWorkshopStatus,
      resetRoomPassword,
      moveMember,
      removeMember,
      downloadExport,
    ],
  );
}
