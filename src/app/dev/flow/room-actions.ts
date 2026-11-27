"use client";

import { useState } from "react";
import { he } from "@/i18n/he";

/** Dev toggles for the room controls on /dev/flow (chat header, banner, settings). */
export interface MockRoomOptions {
  /** false = a migrated room with no password: the "set a room password" banner shows. */
  passwordSet: boolean;
  passwordFails: boolean;
  leaveFails: boolean;
}

const WAIT_MS = 700;
const later = <T>(value: T) =>
  new Promise<T>((resolve) => window.setTimeout(() => resolve(value), WAIT_MS));

/**
 * Stand-ins for setRoomPassword / leaveTeam. A saved password flips `passwordSet` locally, the way
 * the team listener would. A successful leave keeps its spinner (a real leave navigates away).
 */
export function useMockRoom(options: MockRoomOptions) {
  const [setLocally, setSetLocally] = useState(false);
  const [seen, setSeen] = useState(options.passwordSet);
  // The toggle changed: start over from it.
  if (seen !== options.passwordSet) {
    setSeen(options.passwordSet);
    setSetLocally(false);
  }
  return {
    passwordSet: options.passwordSet || setLocally,
    onSetPassword: async () => {
      const answer = await later(options.passwordFails ? he.team.passwordError : null);
      if (!answer) setSetLocally(true);
      return answer;
    },
    onLeave: () => later<string | null>(options.leaveFails ? he.team.leaveError : null),
  };
}
