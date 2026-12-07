// Applying the companion's own Prototype / Test tools of one reply (pure). Both are judged against
// the artifacts saved BEFORE this turn: a plan (or, in Test, an accepted change) saved in the same
// turn never unlocks them. Ids are made here (w1, s1); a wireframe is saved only as a spec that
// passed the validator, so no HTML or code can ever be stored.
import { nextItemId } from "@/lib/stage/own-match";
import {
  checkRenderWireframe,
  checkSimulation,
  latestWireframe,
  MAX_WIREFRAMES_PER_TURN,
} from "@/lib/stage/prototype-guards";
import type { StudentText } from "@/lib/stage/text-match";
import type { Artifacts, SimulatedReaction, StageId, WireframeVersion } from "@/lib/types";
import type { CompanionToolCall } from "./prototype-tools";

export interface CompanionOutcome {
  effects: Pick<Artifacts, "wireframes" | "simulations">;
  applied: CompanionToolCall[];
  ignored: { name: string; reason: string }[];
}

const versioned = (previous: { version: number } | undefined, now: number) => ({
  updatedAt: now,
  version: (previous?.version ?? 0) + 1,
});

export function applyCompanionCalls(
  stage: StageId,
  saved: Artifacts,
  calls: readonly CompanionToolCall[],
  messages: readonly StudentText[],
  briefStakeholders: string,
  now: number,
): CompanionOutcome {
  const effects: CompanionOutcome["effects"] = {};
  const applied: CompanionToolCall[] = [];
  const ignored: CompanionOutcome["ignored"] = [];
  const wireframes: WireframeVersion[] = [...(saved.wireframes?.items ?? [])];
  const simulations: SimulatedReaction[] = [...(saved.simulations?.items ?? [])];
  let rendered = 0;
  let simulated = 0;

  for (const call of calls) {
    if (call.name === "render_wireframe") {
      const reason =
        rendered >= MAX_WIREFRAMES_PER_TURN
          ? `max ${MAX_WIREFRAMES_PER_TURN} wireframe per turn`
          : checkRenderWireframe(stage, saved);
      if (reason) {
        ignored.push({ name: call.name, reason });
        continue;
      }
      const number = (latestWireframe(saved)?.number ?? 0) + 1;
      wireframes.push({
        id: nextItemId("w", wireframes),
        number,
        spec: call.spec,
        author: "companion",
        changeNote: call.changeNote,
        createdAt: now,
      });
      effects.wireframes = { items: [...wireframes], ...versioned(saved.wireframes, now) };
      rendered++;
    } else {
      const reason = checkSimulation(
        stage,
        saved,
        { stakeholder: call.stakeholder, acceptedThisTurn: simulated },
        briefStakeholders,
        messages,
      );
      if (reason) {
        ignored.push({ name: call.name, reason });
        continue;
      }
      simulations.push({
        id: nextItemId("s", simulations),
        stakeholder: call.stakeholder,
        designDecision: call.designDecision,
        reaction: call.reaction,
        checkQuestion: call.checkQuestion,
        // The wireframe the team has seen (saved before this turn).
        wireframeId: latestWireframe(saved)?.id ?? null,
        createdAt: now,
      });
      effects.simulations = { items: [...simulations], ...versioned(saved.simulations, now) };
      simulated++;
    }
    applied.push(call);
  }
  return { effects, applied, ignored };
}
