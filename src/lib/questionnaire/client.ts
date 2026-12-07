// Client calls to /api/questionnaire (pure apart from the injected fetch). Never throw: no token
// -> unauthorized, a network failure or an unreadable answer -> unknown (or mapped from the status).
import { requestHeaders } from "@/lib/auth/view-as-client";
import {
  QUESTIONNAIRE_ANSWERS,
  type QuestionnaireAnswer,
  type QuestionnaireErrorCode,
  type QuestionnaireResult,
  type QuestionnaireState,
} from "@/lib/types";

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;
export type GetToken = () => Promise<string | null>;

export const QUESTIONNAIRE_URL = "/api/questionnaire";

const CODES: readonly QuestionnaireErrorCode[] = [
  "unauthorized",
  "forbidden",
  "invalid_request",
  "not_available",
  "no_team",
  "unknown",
];
const isCode = (value: unknown): value is QuestionnaireErrorCode =>
  (CODES as readonly unknown[]).includes(value);

function fromStatus(status: number): QuestionnaireErrorCode {
  if (status === 400) return "invalid_request";
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_available";
  if (status === 409) return "no_team";
  return "unknown";
}

async function send(
  init: RequestInit,
  getToken: GetToken,
  fetchImpl: FetchLike,
): Promise<{ status: number; data: Record<string, unknown> | null } | QuestionnaireErrorCode> {
  let token: string | null;
  try {
    token = await getToken();
  } catch {
    return "unauthorized";
  }
  if (!token) return "unauthorized";
  let response: Response;
  try {
    response = await fetchImpl(QUESTIONNAIRE_URL, {
      ...init,
      headers: { "Content-Type": "application/json", ...requestHeaders(token) },
      cache: "no-store",
    });
  } catch {
    return "unknown";
  }
  try {
    return { status: response.status, data: (await response.json()) as Record<string, unknown> };
  } catch {
    return { status: response.status, data: null };
  }
}

function errorOf(sent: { status: number; data: Record<string, unknown> | null }) {
  const { status, data } = sent;
  if (data?.ok === false && isCode(data.code)) return data.code;
  return status === 200 ? "unknown" : fromStatus(status);
}

function answersOf(value: unknown): Record<string, QuestionnaireAnswer> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const out: Record<string, QuestionnaireAnswer> = {};
  for (const [id, answer] of Object.entries(value)) {
    if (!(QUESTIONNAIRE_ANSWERS as readonly unknown[]).includes(answer)) return null;
    out[id] = answer as QuestionnaireAnswer;
  }
  return out;
}

export async function fetchQuestionnaire(
  getToken: GetToken,
  fetchImpl: FetchLike = fetch,
): Promise<QuestionnaireState> {
  const sent = await send({ method: "GET" }, getToken, fetchImpl);
  if (typeof sent === "string") return { ok: false, code: sent };
  const { status, data } = sent;
  if (status === 200 && data?.ok === true && typeof data.available === "boolean") {
    const answers = answersOf(data.answers);
    const at = data.submittedAt;
    if (answers && (at === null || typeof at === "number")) {
      return { ok: true, available: data.available, answers, submittedAt: at };
    }
  }
  return { ok: false, code: errorOf(sent) };
}

export async function postQuestionnaire(
  answers: Record<string, QuestionnaireAnswer>,
  getToken: GetToken,
  fetchImpl: FetchLike = fetch,
): Promise<QuestionnaireResult<{ submittedAt: number }>> {
  const body = JSON.stringify({ answers });
  const sent = await send({ method: "POST", body }, getToken, fetchImpl);
  if (typeof sent === "string") return { ok: false, code: sent };
  const { status, data } = sent;
  if (status === 200 && data?.ok === true && typeof data.submittedAt === "number") {
    return { ok: true, submittedAt: data.submittedAt };
  }
  return { ok: false, code: errorOf(sent) };
}
