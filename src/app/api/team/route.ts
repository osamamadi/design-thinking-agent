// POST /api/team { action: "create", name } | { action: "join", teamId, teamCode } |
// { action: "leave" }: students only (docs/rooms-contract.md). Creating a room creates its project
// and returns its 4-digit code; joining needs that code (throttled); leaving may auto-delete it.
// POST route handlers are never cached.
import { runTeamAction } from "@/lib/flow/actions";
import { parseTeamActionBody } from "@/lib/flow/body";
import { handleFlowRoute } from "@/lib/flow/server";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

export async function POST(request: Request): Promise<Response> {
  return handleFlowRoute(request, "team", parseTeamActionBody, ({ caller, store, body }) =>
    runTeamAction({ store }, caller, body),
  );
}
