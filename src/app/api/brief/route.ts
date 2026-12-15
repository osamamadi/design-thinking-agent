// /api/brief: unhooked while the project brief is hidden (docs/simplify-contract.md, Track A).
// GET and POST both answer 404 `not_found`; the real handlers are ./brief-handlers.ts.
import { connection } from "next/server";
import { BRIEF_ERROR_STATUS } from "@/lib/brief/client";
import type { BriefGetResult } from "@/lib/types";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

function notFound(): Response {
  const result: BriefGetResult = { ok: false, code: "not_found" };
  return Response.json(result, {
    status: BRIEF_ERROR_STATUS.not_found,
    headers: { "Cache-Control": "no-store" },
  });
}

// DISABLED (docs/DISABLED-FEATURES.md): was `export { GET, POST } from "./brief-handlers";`
export async function GET(): Promise<Response> {
  await connection(); // answer at request time, never a prerendered response
  return notFound();
}

export async function POST(): Promise<Response> {
  return notFound();
}
