// Client call to POST /api/presence (pure apart from the injected fetch). Never throws: no token
// -> unauthorized, a network failure or an unreadable answer -> unknown.
import { requestHeaders } from "@/lib/auth/view-as-client";
import type { PresenceErrorCode, PresenceResult, SinceItem } from "@/lib/types";

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;
export type GetToken = () => Promise<string | null>;

export const PRESENCE_URL = "/api/presence";
/** Session-storage key: the welcome card was shown in this browser session. */
export const WELCOME_SHOWN_KEY = "dta-welcome-shown";
/** The hook calls the server when the chat opens and every this often while the tab is visible. */
export const PRESENCE_POLL_MS = 5 * 60_000;

const CODES: readonly PresenceErrorCode[] = ["unauthorized", "forbidden", "no_team", "unknown"];
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function sinceList(value: unknown): SinceItem[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is SinceItem =>
      isRecord(item) && (item.kind === "artifact" || item.kind === "stage"),
  );
}

export async function postPresence(
  getToken: GetToken,
  fetchImpl: FetchLike = fetch,
): Promise<PresenceResult> {
  let token: string | null;
  try {
    token = await getToken();
  } catch {
    return { ok: false, code: "unauthorized" };
  }
  if (!token) return { ok: false, code: "unauthorized" };
  try {
    const response = await fetchImpl(PRESENCE_URL, {
      method: "POST",
      headers: { ...requestHeaders(token), "Content-Type": "application/json" },
      body: "{}",
    });
    const data: unknown = await response.json().catch(() => null);
    if (!isRecord(data)) return { ok: false, code: "unknown" };
    if (response.ok && data.ok === true) {
      const previous = data.previousSeenAt;
      return {
        ok: true,
        previousSeenAt: typeof previous === "number" ? previous : null,
        since: sinceList(data.since),
      };
    }
    const code = (CODES as readonly unknown[]).includes(data.code)
      ? (data.code as PresenceErrorCode)
      : "unknown";
    return { ok: false, code };
  } catch {
    return { ok: false, code: "unknown" };
  }
}
