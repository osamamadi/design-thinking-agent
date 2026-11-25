// POST /api/consent { agreed }: the research choice (can be changed any time, any role).
// POST route handlers are never cached.
import { saveConsent } from "@/lib/flow/actions";
import { parseConsentBody } from "@/lib/flow/body";
import { handleFlowRoute } from "@/lib/flow/server";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

export async function POST(request: Request): Promise<Response> {
  return handleFlowRoute(request, "consent", parseConsentBody, ({ caller, store, body }) =>
    saveConsent({ store }, caller, body),
  );
}
