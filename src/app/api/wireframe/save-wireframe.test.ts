import { describe, expect, it } from "vitest";
import { SAVED_PLAN, savedWireframes } from "@/lib/agent/prototype-fixtures";
import { toProject } from "@/lib/data/convert";
import { createMemoryStore } from "@/lib/data/memory-store";
import { paths } from "@/lib/data/paths";
import { newProjectDoc } from "@/lib/data/projects";
import type { DocData } from "@/lib/data/store";
import type { StageId } from "@/lib/types";
import type { WireframeSpec } from "@/lib/wireframe/types";
import { saveTeamWireframe, type SaveWireframeInput } from "./save-wireframe";

const ref = { projectId: "p1" };
const latestSpec = savedWireframes(1).items[0].spec;
const edited: WireframeSpec = {
  ...latestSpec,
  components: [
    latestSpec.components[1],
    { ...latestSpec.components[0], text: "הזמנת חדר שקט" } as WireframeSpec["components"][number],
  ],
};

function world(
  options: {
    stage?: StageId;
    artifacts?: Record<string, unknown>;
    team?: DocData;
    workshop?: DocData;
  } = {},
) {
  return createMemoryStore({
    [paths.project(ref)]: {
      ...newProjectDoc({ teamId: "t1", workshopId: "ws1", memberIds: ["u1"], title: "T", now: 1 }),
      stage: options.stage ?? "prototype",
      artifacts: options.artifacts ?? { prototypePlan: SAVED_PLAN, wireframes: savedWireframes(1) },
    },
    [paths.team("t1")]: { workshopId: "ws1", name: "T", ...options.team },
    [paths.workshop("ws1")]: { name: "W", status: "open", ...options.workshop },
  });
}

const input = (over: Partial<SaveWireframeInput> = {}): SaveWireframeInput => ({
  projectId: "p1",
  baseWireframeId: "w1",
  spec: edited,
  uid: "u1",
  name: "Dana Levi",
  now: 500,
  ...over,
});

describe("saveTeamWireframe", () => {
  it("saves an edit of the latest version as a new team version, with its research event", async () => {
    const store = world();
    const { result } = await saveTeamWireframe(store, input());
    expect(result).toEqual({
      ok: true,
      wireframe: {
        id: "w2",
        number: 2,
        spec: edited,
        author: "team",
        authorName: "Dana",
        changeNote: "",
        createdAt: 500,
      },
    });
    const docs = store.dump();
    const project = toProject("p1", docs[paths.project(ref)]);
    expect(project.artifacts.wireframes?.items.map((w) => w.id)).toEqual(["w1", "w2"]);
    expect(project.artifacts.wireframes?.version).toBe(2);
    expect(project.artifacts.prototypePlan).toEqual(SAVED_PLAN);
    expect(docs[paths.event(ref, "wireframe_version-w2")]).toEqual({
      type: "wireframe_version",
      at: 500,
      authorUid: "u1",
      data: { author: "team", number: 2, components: 2, stage: "prototype" },
    });
  });

  it("refuses a spec that adds, removes or retypes a component (invalid_spec), and an invalid spec", async () => {
    const added: WireframeSpec = {
      ...latestSpec,
      components: [...latestSpec.components, { id: "c3", type: "text", text: "חדש" }],
    };
    const retyped: WireframeSpec = {
      ...latestSpec,
      components: [{ id: "c1", type: "text", text: "x" }, latestSpec.components[1]],
    };
    for (const spec of [added, retyped, { components: [] }, { ...edited, html: "<b>" }]) {
      const store = world();
      expect((await saveTeamWireframe(store, input({ spec }))).result).toEqual({
        ok: false,
        code: "invalid_spec",
      });
      expect(Object.keys(store.dump()).some((p) => p.includes("/events/"))).toBe(false);
    }
  });

  it("refuses a stale base with conflict and returns the latest version", async () => {
    const store = world({
      artifacts: { prototypePlan: SAVED_PLAN, wireframes: savedWireframes(2) },
    });
    const { result } = await saveTeamWireframe(store, input({ baseWireframeId: "w1" }));
    expect(result).toMatchObject({ ok: false, code: "conflict", latest: { id: "w2", number: 2 } });
    expect((await saveTeamWireframe(store, input({ baseWireframeId: null }))).result).toMatchObject(
      { ok: false, code: "conflict" },
    );
  });

  it("membership, closed workshop, stage, plan, wireframe and the 20-version cap", async () => {
    const code = async (store = world(), over: Partial<SaveWireframeInput> = {}) => {
      const { result } = await saveTeamWireframe(store, input(over));
      return result.ok ? "ok" : result.code;
    };
    expect(await code(world(), { projectId: "nope" })).toBe("not_found");
    expect(await code(world(), { uid: "stranger" })).toBe("forbidden");
    expect(await code(world({ team: { workshopClosed: true } }))).toBe("workshop_closed");
    expect(await code(world({ workshop: { status: "closed" } }))).toBe("workshop_closed");
    expect(await code(world({ stage: "ideate-convergent" }))).toBe("not_allowed");
    expect(await code(world({ artifacts: { wireframes: savedWireframes(1) } }))).toBe(
      "not_allowed",
    );
    expect(await code(world({ artifacts: { prototypePlan: SAVED_PLAN } }))).toBe("not_allowed");
    expect(
      await code(
        world({ artifacts: { prototypePlan: SAVED_PLAN, wireframes: savedWireframes(20) } }),
        {
          baseWireframeId: "w20",
        },
      ),
    ).toBe("limit");
    expect(await code(world({ stage: "test" }))).toBe("ok");
  });

  it("saving the same spec again creates nothing", async () => {
    const store = world();
    const { result } = await saveTeamWireframe(store, input({ spec: latestSpec }));
    expect(result).toMatchObject({ ok: true, wireframe: { id: "w1" } });
    const project = toProject("p1", store.dump()[paths.project(ref)]);
    expect(project.artifacts.wireframes?.items).toHaveLength(1);
  });

  it("works for an old project document without wireframes as not_allowed (never crashes)", async () => {
    const store = world({ artifacts: {} });
    expect((await saveTeamWireframe(store, input())).result).toEqual({
      ok: false,
      code: "not_allowed",
    });
  });
});
