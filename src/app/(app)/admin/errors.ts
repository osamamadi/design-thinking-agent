import { he } from "@/i18n/he";
import type { AdminErrorCode } from "@/lib/types";

/** Hebrew text for a failed admin action (every AdminErrorCode has its own line). */
export const adminErrorText = (code: AdminErrorCode): string => he.admin.errors[code];
