// Dev-only mock mode: the browser's read/write access to the in-memory mock store.
// Answers 404 unless DEV_MOCK=1 outside production (see src/lib/dev-mock/enabled.ts).
import { toConversation, toMessage, toUserProfile } from "@/lib/data/convert";
import { paths } from "@/lib/data/paths";
import { newUserDoc } from "@/lib/data/users";
import { isDevMock } from "@/lib/dev-mock/enabled";
import { getDevMockStore } from "@/lib/dev-mock/server-store";
import { MOCK_UID, MOCK_USER_SEED } from "@/lib/dev-mock/user";
import { isValidId } from "@/lib/ids";

const NO_STORE = { "Cache-Control": "no-store" };

function notFound(): Response {
  return new Response("Not found", { status: 404 });
}

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: NO_STORE });
}

/** GET ?kind=user | conversations | conversation&id= | messages&id= (always the mock user). */
export async function GET(request: Request): Promise<Response> {
  if (!isDevMock()) return notFound();
  const store = getDevMockStore();
  const params = new URL(request.url).searchParams;
  const kind = params.get("kind");
  const id = params.get("id");

  if (kind === "user") {
    const data = await store.get(paths.user(MOCK_UID));
    return json(data ? toUserProfile(MOCK_UID, data) : null);
  }
  if (kind === "conversations") {
    const rows = await store.list(paths.conversations(MOCK_UID), {
      orderBy: "updatedAt",
      direction: "desc",
    });
    return json(rows.map((row) => toConversation(row.id, row.data)));
  }
  if (!isValidId(id)) return json({ error: "bad id" }, 400);
  const ref = { uid: MOCK_UID, conversationId: id };
  if (kind === "conversation") {
    const data = await store.get(paths.conversation(ref));
    return json(data ? toConversation(id, data) : null);
  }
  if (kind === "messages") {
    const rows = await store.list(paths.messages(ref), { orderBy: "createdAt", direction: "asc" });
    return json(rows.map((row) => toMessage(row.id, row.data)));
  }
  return json({ error: "bad kind" }, 400);
}

/** POST { action: "ensureUser" | "completeOnboarding" } */
export async function POST(request: Request): Promise<Response> {
  if (!isDevMock()) return notFound();
  const store = getDevMockStore();
  let action: unknown;
  try {
    action = ((await request.json()) as { action?: unknown }).action;
  } catch {
    return json({ error: "bad body" }, 400);
  }
  if (action === "ensureUser") {
    await store.create(paths.user(MOCK_UID), newUserDoc(MOCK_USER_SEED, Date.now()));
    return json({ ok: true });
  }
  if (action === "completeOnboarding") {
    await store.create(paths.user(MOCK_UID), newUserDoc(MOCK_USER_SEED, Date.now()));
    await store.set(paths.user(MOCK_UID), { onboardingCompleted: true }, { merge: true });
    return json({ ok: true });
  }
  return json({ error: "bad action" }, 400);
}
