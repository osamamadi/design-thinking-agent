import { he } from "@/i18n/he";
import type { AdminErrorCode } from "@/lib/types";

/** Hebrew text for a failed admin action. */
export const adminErrorText = (code: AdminErrorCode): string => he.admin.errors[code];
