// The local end-to-end walk (docs/E2E-LOCAL.md), offline: a team of two plays the scripted
// messages of all six stages, in order, through the real chat turn, the real prompts and the real
// stage action, on ONE in-memory store, answered by the scripted model (src/lib/gemini/scripted.ts).
// If this passes, a browser run that pastes the same messages can reach the Test stage.
import { describe, expect, it } from "vitest";
import { collect } from "@/lib/chat/turn-test-utils";
import { startChatTurn } from "@/lib/chat/turn";
import { toProject } from "@/lib/data/convert";
import { createMemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { newProjectDoc } from "@/lib/data/projects";
import { runStageAction } from "@/lib/data/stage-actions";
import { createScriptedProvider } from "@/lib/gemini/scripted";
import { buildSystemPrompt } from "@/lib/prompt";
import { STAGES, type StageId } from "@/lib/types";
import { E2E_EVALS_DIR, e2eMessages } from "./messages";

const ref = { projectId: "e2e-project" };
const TEAM = [
  { uid: "u1", name: "Dana" },
  { uid: "u2", name: "Yossi" },
];

describe("local e2e walk with the scripted model", () => {
  it("walks a team of two through all six stages", async () => {
    const store = createMemoryStore({
      [paths.project(ref)]: newProjectDoc({
        teamId: "e2e-team",
        workshopId: "e2e-workshop",
        memberIds: TEAM.map((m) => m.uid),
        title: "E2E team",
        now: 1,
      }),
    });
    const provider = createScriptedProvider(E2E_EVALS_DIR);
    const stages = await e2eMessages();
    let clock = Date.UTC(2026, 11, 7, 8);
    let n = 0;
    const project = async () => toProject(ref.projectId, (await store.get(paths.project(ref)))!);
    const ignored: string[] = [];

    for (const { stage, messages } of stages) {
      expect((await project()).stage).toBe(stage);
      for (const text of messages) {
        const member = TEAM[n % TEAM.length];
        n++;
        const events = await collect(
          await startChatTurn(
            {
              store,
              provider,
              systemPrompt: buildSystemPrompt,
              toolFollowUp: false,
              now: () => (clock += 1000),
              log: (message, details) => {
                if (message.includes("ignored"))
                  ignored.push(`${stage}: ${JSON.stringify(details)}`);
              },
            },
            {
              uid: member.uid,
              authorName: member.name,
              userSeed: {
                displayName: member.name,
                email: `${member.uid}@e2e.test`,
                photoURL: null,
              },
              body: { projectId: ref.projectId, messageId: `e2e-msg-${n}`, text },
              signal: new AbortController().signal,
            },
          ),
        );
        expect(events.filter((e) => e.type === "error")).toEqual([]);
      }
      const next: StageId | undefined = STAGES[STAGES.indexOf(stage) + 1];
      if (!next) break;
      expect((await project()).pendingTransition?.to, `${stage}: ${ignored.join("\n")}`).toBe(next);
      const { result } = await runStageAction(store, {
        uid: TEAM[0].uid,
        body: { projectId: ref.projectId, action: "confirm" },
        now: (clock += 1000),
      });
      expect(result.ok).toBe(true);
    }

    const end = await project();
    expect(end.stage).toBe("test");
    expect(end.completedStages).toEqual(STAGES.filter((s) => s !== "test"));
    const a = end.artifacts;
    expect(a.persona?.content).toBeTruthy();
    expect(a.problem?.hmw).toBeTruthy();
    expect(a.ideas?.items.length).toBeGreaterThanOrEqual(6);
    expect(a.chosenIdea?.ideaId).toBeTruthy();
    expect(a.prototypePlan).toBeTruthy();
    expect(a.wireframes?.items.length).toBeGreaterThanOrEqual(2);
  });
});
