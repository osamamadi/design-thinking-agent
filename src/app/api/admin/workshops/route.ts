// GET /api/admin/workshops: every workshop, newest first (admin, staff).
// POST /api/admin/workshops { name }: creates a workshop with a unique join code (admin).
// Others get 404 (src/lib/admin/server.ts). Responses are never cached.
import { parseCreateWorkshopBody } from "@/lib/admin/access";
import { handleAdminRoute, readJson } from "@/lib/admin/server";
import { listWorkshopSummaries, toWorkshopSummary } from "@/lib/admin/views";
import { createWorkshopRepository } from "@/lib/data/workshops";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

export async function GET(request: Request): Promise<Response> {
  return handleAdminRoute(request, "workshops", "read", async ({ store }) => ({
    ok: true,
    workshops: await listWorkshopSummaries(store),
  }));
}

export async function POST(request: Request): Promise<Response> {
  return handleAdminRoute(request, "workshops", "manage", async ({ caller, store }) => {
    const body = parseCreateWorkshopBody(await readJson(request));
    if (!body) return { ok: false, code: "invalid_request" };
    const workshop = await createWorkshopRepository(store).create({
      name: body.name,
      createdBy: caller.uid,
      now: Date.now(),
    });
    return { ok: true, workshop: toWorkshopSummary(workshop, 0) };
  });
}
