"use client";

// STUB from the Phase 5 contract commit: the developer replaces the body, not the signature.
import type { BriefPointer, UseBriefResult } from "@/lib/types";

export function useBrief(_projectId: string, _pointer: BriefPointer | null): UseBriefResult {
  return {
    status: "loading",
    brief: null,
    refresh: () => {},
    save: async () => ({ ok: false, code: "unknown" }),
  };
}
