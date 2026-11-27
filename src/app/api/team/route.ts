// POST /api/team { action: "create", name, password } | { action: "join", teamId, password } |
// { action: "leave" } | { action: "set_password", password }: students only
// (docs/rooms-contract.md v2). Creating a room creates its project and stores only a hash of its
// password; joining needs that password (throttled); any member can change it; leaving may
// auto-delete the room. Passwords and hashes are never returned. POST handlers are never cached.
import { runTeamAction } from "@/lib/flow/actions";
import { parseTeamActionBody } from "@/lib/flow/body";
import { handleFlowRoute } from "@/lib/flow/server";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

export async function POST(request: Request): Promise<Response> {
  return handleFlowRoute(request, "team", parseTeamActionBody, ({ caller, store, body }) =>
    runTeamAction({ store }, caller, body),
  );
}
