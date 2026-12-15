// POST /api/workshop/join: unhooked. Every student is in the one default workshop
// (docs/simplify-contract.md, Track A), so joining by code always answers 404 `not_found`.
// The real handler is ./join-handler.ts.
// POST route handlers are never cached.
import { flowJson } from "@/lib/flow/server";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

// DISABLED (docs/DISABLED-FEATURES.md): was `export { POST } from "./join-handler";`
export async function POST(): Promise<Response> {
  return flowJson({ ok: false, code: "not_found" });
}
