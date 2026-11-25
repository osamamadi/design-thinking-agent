// Server only (Admin SDK): who is calling an API route. Verifies the Firebase ID token from
// `Authorization: Bearer <token>` and runs resolveCaller (creates users/{uid}, sets the role).
// Every API route goes through this. Never import from client code.
import { bearerToken } from "@/lib/chat/validate";
import { createAdminStore } from "@/lib/data/admin-store";
import type { DocStore } from "@/lib/data/store";
import type { UserSeed } from "@/lib/data/users";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { resolveCaller, seedFromToken, type Caller } from "./session";
import { VIEW_AS_HEADER } from "./view-as";

export type AuthenticatedRequest =
  | { ok: true; caller: Caller; seed: UserSeed; store: DocStore }
  /** `unauthorized`: no / invalid token. `unknown`: the server could not check it. */
  | { ok: false; code: "unauthorized" | "unknown" };

type Log = (message: string, details?: Record<string, unknown>) => void;

/** Safe error summary for server logs (no request data, no secrets). */
function summary(error: unknown): Record<string, unknown> {
  if (!(error instanceof Error)) return { value: String(error) };
  const e = error as Error & { code?: unknown };
  return { name: e.name, message: e.message, code: e.code };
}

export async function authenticateRequest(
  request: Request,
  log: Log,
): Promise<AuthenticatedRequest> {
  const token = bearerToken(request.headers.get("authorization"));
  if (!token) return { ok: false, code: "unauthorized" };

  let decoded: Awaited<ReturnType<ReturnType<typeof getAdminAuth>["verifyIdToken"]>>;
  try {
    decoded = await getAdminAuth().verifyIdToken(token);
  } catch (error) {
    log("token verification failed", summary(error));
    return { ok: false, code: "unauthorized" };
  }

  try {
    const store = createAdminStore(getAdminDb());
    // "View as": resolveCaller lowers the role for a real admin only (never raises it).
    const caller = await resolveCaller(decoded, store, {
      viewAs: request.headers.get(VIEW_AS_HEADER),
    });
    return { ok: true, caller, seed: seedFromToken(decoded), store };
  } catch (error) {
    log("could not resolve the caller", summary(error));
    return { ok: false, code: "unknown" };
  }
}
