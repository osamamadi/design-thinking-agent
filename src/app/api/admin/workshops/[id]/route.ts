// GET /api/admin/workshops/[id]: the workshop and its teams, latest activity first (admin, staff).
// PATCH /api/admin/workshops/[id] { status: "open" | "closed" }: close / reopen (admin).
// Others get 404 (src/lib/admin/server.ts). Responses are never cached.
import { parseWorkshopStatusBody } from "@/lib/admin/access";
import { handleAdminRoute, idParam, readJson } from "@/lib/admin/server";
import { buildWorkshopDetail } from "@/lib/admin/views";
import { createWorkshopRepository } from "@/lib/data/workshops";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context): Promise<Response> {
  return handleAdminRoute(request, "workshops/[id]", "read", async ({ store }) => {
    const id = await idParam(params);
    const detail = id ? await buildWorkshopDetail(store, id) : null;
    return detail ? { ok: true, ...detail } : { ok: false, code: "not_found" };
  });
}

export async function PATCH(request: Request, { params }: Context): Promise<Response> {
  return handleAdminRoute(request, "workshops/[id]", "manage", async ({ store }) => {
    const id = await idParam(params);
    if (!id) return { ok: false, code: "not_found" };
    const body = parseWorkshopStatusBody(await readJson(request));
    if (!body) return { ok: false, code: "invalid_request" };
    const found = await createWorkshopRepository(store).setStatus(id, body.status);
    return found ? { ok: true } : { ok: false, code: "not_found" };
  });
}
