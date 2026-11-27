// POST /api/admin/teams/[id]/password { password }: the admin sets / resets a room's password
// (docs/rooms-contract.md v2). Admin only (others get 404). No throttle. The password is hashed
// (scrypt) into roomSecrets/{id}; nothing about it is ever returned or logged. Answers
// AdminResult; errors not_found, invalid_password, invalid_request. Never cached.
import { parseRoomPasswordBody } from "@/lib/admin/access";
import { handleAdminRoute, idParam, readJson } from "@/lib/admin/server";
import { createRoomPasswords } from "@/lib/data/room-secrets";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context): Promise<Response> {
  return handleAdminRoute(request, "teams/[id]/password", async ({ store }) => {
    const teamId = await idParam(params);
    if (!teamId) return { ok: false, code: "not_found" };
    const body = parseRoomPasswordBody(await readJson(request));
    if (body === null) return { ok: false, code: "invalid_request" };
    if (body === "invalid_password") return { ok: false, code: "invalid_password" };
    const result = await createRoomPasswords(store).setForTeam({
      teamId,
      password: body.password,
      now: Date.now(),
    });
    return result.ok ? { ok: true } : { ok: false, code: result.code };
  });
}
