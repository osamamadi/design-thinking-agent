// POST /api/stage logic: confirm / dismiss the pending transition, or go back (one transaction).
// Framework-free so it runs against the in-memory store in tests.
import {
  applyTransition,
  canGoBack,
  validateTransition,
  type StageChange,
} from "@/lib/stage/transitions";
import type { Conversation, StageActionBody, StageActionResult } from "@/lib/types";
import { toConversation } from "./convert";
import { paths } from "./paths";
import type { DocData, DocStore } from "./store";

export interface StageActionInput {
  uid: string;
  body: StageActionBody;
  now: number;
}

export interface StageActionOutcome {
  result: StageActionResult;
  /** Why a request was refused (server log only). */
  detail?: string;
}

type Decision = { write: DocData | null; outcome: StageActionOutcome };

const ok = (conversation: Pick<Conversation, "stage">, write: DocData | null): Decision => ({
  write,
  outcome: { result: { ok: true, stage: conversation.stage } },
});
const refuse = (detail: string, write: DocData | null = null): Decision => ({
  write,
  outcome: { result: { ok: false, code: "not_allowed" }, detail },
});
const change = (patch: StageChange): DocData => ({ ...patch });

/** Pure decision for one action against the current conversation. */
export function decideStageAction(
  conversation: Conversation,
  body: StageActionBody,
  now: number,
): Decision {
  switch (body.action) {
    case "dismiss":
      return ok(conversation, conversation.pendingTransition ? { pendingTransition: null } : null);
    case "back": {
      if (!canGoBack(conversation, body.to)) return refuse(`cannot go back to ${body.to}`);
      return ok({ stage: body.to }, change(applyTransition(conversation, body.to, "student", now)));
    }
    case "confirm": {
      const pending = conversation.pendingTransition;
      if (!pending) {
        // Idempotent: a repeated confirm after the move succeeded reports the current stage.
        const last = conversation.stageHistory.at(-1);
        if (last?.initiatedBy === "agent" && last.to === conversation.stage) {
          return ok(conversation, null);
        }
        return refuse("no pending transition");
      }
      const check = validateTransition(conversation, pending.to);
      if (!check.ok) {
        return refuse(`stale suggestion: ${check.reason}`, { pendingTransition: null });
      }
      return ok(
        { stage: pending.to },
        change(applyTransition(conversation, pending.to, "agent", now)),
      );
    }
  }
}

export async function runStageAction(
  store: DocStore,
  input: StageActionInput,
): Promise<StageActionOutcome> {
  const path = paths.conversation({ uid: input.uid, conversationId: input.body.conversationId });
  return store.transaction(async (tx) => {
    const data = await tx.get(path);
    if (!data) {
      return { result: { ok: false, code: "not_found" }, detail: "unknown conversation" };
    }
    const decision = decideStageAction(
      toConversation(input.body.conversationId, data),
      input.body,
      input.now,
    );
    if (decision.write) tx.set(path, decision.write, { merge: true });
    return decision.outcome;
  });
}
