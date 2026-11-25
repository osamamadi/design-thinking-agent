// POST /api/team { action: "create", name } | { action: "join", teamCode }: students only.
// Creating a team creates its project; joining adds the student to team + project.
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
