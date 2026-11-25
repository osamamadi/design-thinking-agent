// GET /api/admin/teams/[id]: read-only team view (conversation with authors, stage history,
// persona, events timeline) for admin and staff. Others get 404. Never cached.
import { handleAdminRoute, idParam } from "@/lib/admin/server";
import { buildTeamDetail } from "@/lib/admin/views";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context): Promise<Response> {
  return handleAdminRoute(request, "teams/[id]", "read", async ({ store }) => {
    const id = await idParam(params);
    const detail = id ? await buildTeamDetail(store, id) : null;
    return detail ? { ok: true, ...detail } : { ok: false, code: "not_found" };
  });
}
