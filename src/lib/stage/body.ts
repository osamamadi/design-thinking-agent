// Validation of the /api/stage request body and response codes (pure, shared by route and hook).
import { isValidId } from "@/lib/ids";
import type { StageActionBody, StageErrorCode } from "@/lib/types";
import { isStageId } from "./order";

export function parseStageActionBody(value: unknown): StageActionBody | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (!isValidId(v.projectId)) return null;
  const projectId = v.projectId;
  if (v.action === "confirm" || v.action === "dismiss") return { projectId, action: v.action };
  if (v.action === "back" && isStageId(v.to)) return { projectId, action: "back", to: v.to };
  return null;
}

const STAGE_ERROR_CODES: readonly StageErrorCode[] = [
  "unauthorized",
  "rate_limited",
  "model_unavailable",
  "invalid_request",
  "network",
  "unknown",
  "not_found",
  "not_allowed",
  "forbidden",
  "reply_in_progress",
  "daily_limit",
  "workshop_closed",
];

export function isStageErrorCode(value: unknown): value is StageErrorCode {
  return (STAGE_ERROR_CODES as readonly unknown[]).includes(value);
}

export const STAGE_ERROR_STATUS: Record<StageErrorCode, number> = {
  invalid_request: 400,
  unauthorized: 401,
  not_allowed: 403,
  forbidden: 403,
  not_found: 404,
  reply_in_progress: 409,
  daily_limit: 429,
  workshop_closed: 409,
  rate_limited: 429,
  model_unavailable: 503,
  network: 502,
  unknown: 500,
};
