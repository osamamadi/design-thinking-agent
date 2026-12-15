// POST /api/session: called after every sign-in / session restore. Verifies the token, creates
// users/{uid} if it is missing and sets the role from ADMIN_EMAILS (docs/phase-3-contract.md).
// For a student it also creates the default workshop when missing and points `activeWorkshop` at
// it (docs/simplify-contract.md, Track A): there is no join code any more.
// Answers the EFFECTIVE role (a real admin's `x-view-as` view) and the real one; the client
// calls it again whenever the admin switches the view.
// POST route handlers are never cached.
import { enterDefaultWorkshop } from "@/lib/flow/actions";
import { handleFlowRoute } from "@/lib/flow/server";
import type { SessionResult } from "@/lib/types";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

export async function POST(request: Request): Promise<Response> {
  return handleFlowRoute(
    request,
    "session",
    () => ({}),
    async ({ caller, store }): Promise<SessionResult> => {
      await enterDefaultWorkshop({ store }, caller);
      return { ok: true, role: caller.role, realRole: caller.realRole };
    },
  );
}
