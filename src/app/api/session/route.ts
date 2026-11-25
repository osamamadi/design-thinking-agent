// POST /api/session: called once after sign-in. Verifies the token, creates users/{uid} if it is
// missing and sets the role from ADMIN_EMAILS / STAFF_EMAILS (docs/phase-3-contract.md).
// Answers the EFFECTIVE role (a real admin's `x-view-as` view) and the real one; the client
// calls it again whenever the admin switches the view.
// POST route handlers are never cached.
import { handleFlowRoute } from "@/lib/flow/server";
import type { SessionResult } from "@/lib/types";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

export async function POST(request: Request): Promise<Response> {
  return handleFlowRoute(
    request,
    "session",
    () => ({}),
    async ({ caller }): Promise<SessionResult> => ({
      ok: true,
      role: caller.role,
      realRole: caller.realRole,
    }),
  );
}
