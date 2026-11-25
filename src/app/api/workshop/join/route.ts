// POST /api/workshop/join { joinCode }: students only; sets users/{uid}.activeWorkshop.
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
