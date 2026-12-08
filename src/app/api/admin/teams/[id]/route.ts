// GET /api/admin/teams/[id]: read-only team view (conversation with authors, stage history,
// persona, events timeline) for admin only. Others get 404. Never cached.
// `?since=<epoch ms>`: only messages and events from shortly before that time (the admin's
// later polls; the client merges them). A malformed `since` is invalid_request.
import { handleAdminRoute, idParam } from "@/lib/admin/server";
import { parseSince } from "@/lib/admin/access";
import { buildTeamDetail } from "@/lib/admin/views";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context): Promise<Response> {
  return handleAdminRoute(request, "teams/[id]", async ({ store }) => {
    const id = await idParam(params);
    const since = parseSince(new URL(request.url).searchParams.get("since"));
    if (since === "invalid") return { ok: false, code: "invalid_request" };
    const detail = id ? await buildTeamDetail(store, id, since) : null;
    return detail ? { ok: true, ...detail } : { ok: false, code: "not_found" };
  });
}
