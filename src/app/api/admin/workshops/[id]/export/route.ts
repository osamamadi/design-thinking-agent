// GET /api/admin/workshops/[id]/export?file=messages|events|participants|questionnaire (admin only).
// Pseudonymised CSV of the participants who agreed to the research (src/lib/admin/export.ts),
// UTF-8 with BOM, downloaded as an attachment. Others get 404. Never cached.
import { parseExportFile } from "@/lib/admin/access";
import { runExport } from "@/lib/admin/export-run";
import { handleAdminRoute, idParam, NO_STORE } from "@/lib/admin/server";

// No `runtime` export: it is rejected with cacheComponents, and Node.js is already the default.

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context): Promise<Response> {
  return handleAdminRoute(request, "workshops/[id]/export", async ({ caller, store }) => {
    const id = await idParam(params);
    if (!id) return { ok: false, code: "not_found" };
    const file = parseExportFile(new URL(request.url).searchParams.get("file"));
    if (!file) return { ok: false, code: "invalid_request" };
    const result = await runExport(store, caller, id, file);
    if (!result.ok) return result;
    return new Response(result.csv, {
      status: 200,
      headers: {
        ...NO_STORE,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${result.fileName}"`,
      },
    });
  });
}
