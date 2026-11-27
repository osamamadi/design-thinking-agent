"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { acceptFlow, getFlow } from "@/lib/flow/client";
import type { FlowErrorCode, LoadStatus, RoomSummary, UseRoomsResult } from "@/lib/types";
import { useAuth, useFirebaseUser } from "./auth";
import { startRoomsPoller, type RoomsPoller } from "./rooms-poller";

interface Keyed {
  key: string;
  status: LoadStatus;
  rooms: RoomSummary[];
  error: FlowErrorCode | null;
}

/**
 * The room list of the student's active workshop (GET /api/rooms). Polls ONLY while `enabled`
 * (the room-list screen is open and the student is not in a room) and the tab is visible: every
 * 15 s, right away when the tab becomes visible again, and on refresh() (call it after the
 * student's own actions). A failed background refresh keeps the last list (status "ready",
 * `error` set). Mount it on the room-list screen only.
 */
export function useRooms({ enabled }: { enabled: boolean }): UseRoomsResult {
  const user = useFirebaseUser();
  const authStatus = useAuth().status;
  const workshopId = useAuth().user?.activeWorkshop?.id ?? null;
  const key = user && workshopId ? `${user.uid}|${workshopId}` : null;
  const [state, setState] = useState<Keyed | null>(null);
  const poller = useRef<RoomsPoller | null>(null);

  useEffect(() => {
    if (!user || !key) return;
    const getToken = () => user.getIdToken();
    const started = startRoomsPoller({
      enabled,
      load: () => getFlow("/api/rooms", getToken, acceptFlow.rooms),
      onResult: (result) =>
        setState((previous) => {
          if (result.ok) return { key, status: "ready", rooms: result.rooms, error: null };
          const kept = previous?.key === key && previous.status === "ready" ? previous : null;
          return kept
            ? { ...kept, error: result.code }
            : { key, status: "error", rooms: [], error: result.code };
        }),
    });
    poller.current = started;
    return () => {
      started?.stop();
      if (poller.current === started) poller.current = null;
    };
  }, [enabled, key, user]);

  const refresh = useCallback(() => poller.current?.refresh(), []);

  if (!key) {
    return authStatus === "signed-out"
      ? { status: "error", rooms: [], error: "unauthorized", refresh }
      : { status: "loading", rooms: [], error: null, refresh };
  }
  if (state?.key !== key) return { status: "loading", rooms: [], error: null, refresh };
  return { status: state.status, rooms: state.rooms, error: state.error, refresh };
}
