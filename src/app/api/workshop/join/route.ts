// POST /api/workshop/join { joinCode (6 digits) }: students only; sets users/{uid}.activeWorkshop.
// Wrong codes are throttled per student (too_many_attempts + retryAfterSec).
// POST route handlers are never cached.
import { joinWorkshop } from "@/lib/flow/actions";
import { parseJoinWorkshopBody } from "@/lib/flow/body";
import { handleFlowRoute } from "@/lib/flow/server";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

export async function POST(request: Request): Promise<Response> {
  return handleFlowRoute(
    request,
    "workshop/join",
    parseJoinWorkshopBody,
    ({ caller, store, body }) => joinWorkshop({ store }, caller, body),
  );
}
