// POST /api/admin/teams/[id]/members { action: "remove", uid } | { action: "move", uid, toTeamId }
// Admin only (others get 404). No room code and no throttle; the limit of 4 and "same workshop
// only" still apply, and the source room is auto-deleted when it ends up empty with no messages
// (docs/rooms-contract.md). Answers AdminResult<{ deleted }>. Never cached.
import { parseMemberActionBody } from "@/lib/admin/access";
import { handleAdminRoute, idParam, readJson } from "@/lib/admin/server";
import { createTeamMembership } from "@/lib/data/team-membership";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context): Promise<Response> {
  return handleAdminRoute(request, "teams/[id]/members", async ({ store }) => {
    const teamId = await idParam(params);
    if (!teamId) return { ok: false, code: "not_found" };
    const body = parseMemberActionBody(await readJson(request));
    if (!body) return { ok: false, code: "invalid_request" };
    const membership = createTeamMembership(store);
    const now = Date.now();
    const result =
      body.action === "remove"
        ? await membership.removeMember({ teamId, uid: body.uid, now })
        : await membership.moveMember({ teamId, uid: body.uid, toTeamId: body.toTeamId, now });
    return result.ok ? { ok: true, deleted: result.deleted } : { ok: false, code: result.code };
  });
}
