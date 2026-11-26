// GET /api/rooms: the room list of the caller's active workshop (students only), oldest first.
// One read of roomSummaries/{workshopId} (rebuilt once when missing); never carries room codes.
// The response is never cached: it reads the Authorization header and sends `no-store`.
import { listRooms } from "@/lib/flow/actions";
import { handleFlowGet } from "@/lib/flow/server";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

export async function GET(request: Request): Promise<Response> {
  return handleFlowGet(request, "rooms", ({ caller, store }) => listRooms({ store }, caller));
}
