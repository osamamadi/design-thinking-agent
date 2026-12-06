// STUB (Team Lead, docs/must-list-contract.md). Track A replaces this file with the real hook
// (GET / POST /api/questionnaire). Until then it reports "loading" and refuses to submit.
import type { UseQuestionnaireResult } from "@/lib/types";

export function useQuestionnaire(): UseQuestionnaireResult {
  return {
    status: "loading",
    available: false,
    answers: {},
    submittedAt: null,
    submit: async () => ({ ok: false, code: "unknown" }),
    refresh: () => {},
  };
}
