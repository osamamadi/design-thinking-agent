"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchQuestionnaire, postQuestionnaire } from "@/lib/questionnaire/client";
import type {
  QuestionnaireAnswer,
  QuestionnaireResult,
  UseQuestionnaireResult,
} from "@/lib/types";
import { useFirebaseUser } from "./auth";

interface Loaded {
  uid: string;
  status: "ready" | "error";
  available: boolean;
  answers: Record<string, QuestionnaireAnswer>;
  submittedAt: number | null;
}

/**
 * The caller's own questionnaire answers (GET /api/questionnaire) and `submit` (POST). Voluntary:
 * nothing in the app waits for it. `available` is false in production while the definition is
 * the placeholder: then the end screen does not show the card. `submit` never throws; on success
 * the saved answers show right away. A failed reload keeps what was shown.
 */
export function useQuestionnaire(): UseQuestionnaireResult {
  const user = useFirebaseUser();
  const [state, setState] = useState<Loaded | null>(null);
  const [reload, setReload] = useState(0);
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!user) return;
    let active = true;
    void fetchQuestionnaire(() => user.getIdToken()).then((result) => {
      if (!active) return;
      setState((previous) => {
        if (result.ok) {
          return {
            uid: user.uid,
            status: "ready",
            available: result.available,
            answers: result.answers,
            submittedAt: result.submittedAt,
          };
        }
        return previous?.uid === user.uid && previous.status === "ready"
          ? previous
          : { uid: user.uid, status: "error", available: false, answers: {}, submittedAt: null };
      });
    });
    return () => {
      active = false;
    };
  }, [user, reload]);

  const refresh = useCallback(() => setReload((n) => n + 1), []);

  const submit = useCallback(
    async (answers: Record<string, QuestionnaireAnswer>): Promise<QuestionnaireResult> => {
      if (!user) return { ok: false, code: "unauthorized" };
      let result: Awaited<ReturnType<typeof postQuestionnaire>>;
      try {
        result = await postQuestionnaire(answers, () => user.getIdToken());
      } catch (cause) {
        console.error("[useQuestionnaire] submit failed", cause);
        return { ok: false, code: "unknown" };
      }
      if (result.ok) {
        const submittedAt = result.submittedAt;
        setState({ uid: user.uid, status: "ready", available: true, answers, submittedAt });
      }
      return result;
    },
    [user],
  );

  if (!uid || state?.uid !== uid) {
    return { status: "loading", available: false, answers: {}, submittedAt: null, submit, refresh };
  }
  return {
    status: state.status,
    available: state.available,
    answers: state.answers,
    submittedAt: state.submittedAt,
    submit,
    refresh,
  };
}
