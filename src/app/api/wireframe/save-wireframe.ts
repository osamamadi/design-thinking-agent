// POST /api/wireframe logic (docs/must-list-contract.md "Server pieces"): a team member saves an
// edit of the latest wireframe's labels and order as a new version (author "team"), with its
// research event, in one transaction. Framework-free so it runs against the memory store in tests.
import { toProject } from "@/lib/data/convert";
import { eventIds, writeEvent } from "@/lib/data/events";
import { paths } from "@/lib/data/paths";
import type { DocStore } from "@/lib/data/store";
import { nextItemId } from "@/lib/stage/own-match";
import { latestWireframe, MAX_WIREFRAME_VERSIONS } from "@/lib/stage/prototype-guards";
import { firstName } from "@/lib/stage/text-match";
import type { WireframeSaveResult, WireframeVersion } from "@/lib/types";
import { countComponents } from "@/lib/wireframe/outline";
import { checkSameShape } from "@/lib/wireframe/same-shape";
import { validateWireframe } from "@/lib/wireframe/schema";

export interface SaveWireframeInput {
  projectId: string;
  baseWireframeId: string | null;
  /** Untrusted: validated here. */
  spec: unknown;
  uid: string;
  /** The caller's display name (the version keeps the first name). */
  name: string;
  now: number;
}

export interface SaveWireframeOutcome {
  result: WireframeSaveResult;
  /** Why a request was refused (server log only). */
  detail?: string;
}

const refuse = (
  code: Exclude<WireframeSaveResult, { ok: true }>["code"],
  detail: string,
  latest?: WireframeVersion,
): SaveWireframeOutcome => ({
  result: latest ? { ok: false, code, latest } : { ok: false, code },
  detail,
});

export async function saveTeamWireframe(
  store: DocStore,
  input: SaveWireframeInput,
): Promise<SaveWireframeOutcome> {
  const ref = { projectId: input.projectId };
  const projectPath = paths.project(ref);
  return store.transaction(async (tx) => {
    const data = await tx.get(projectPath);
    if (!data) return refuse("not_found", "unknown project");
    const project = toProject(input.projectId, data);
    if (!project.memberIds.includes(input.uid)) return refuse("forbidden", "not a member");

    // Closed workshop: the team doc mirrors it (Track A); the workshop doc is checked too, for
    // teams written before the mirror existed.
    const team = project.teamId ? await tx.get(paths.team(project.teamId)) : null;
    const workshop = project.workshopId ? await tx.get(paths.workshop(project.workshopId)) : null;
    if (team?.workshopClosed === true || workshop?.status === "closed") {
      return refuse("workshop_closed", "the workshop is closed");
    }

    const { artifacts } = project;
    if (project.stage !== "prototype" && project.stage !== "test") {
      return refuse("not_allowed", `stage ${project.stage}`);
    }
    if (!artifacts.prototypePlan) return refuse("not_allowed", "no prototype plan yet");
    const latest = latestWireframe(artifacts);
    if (!latest) return refuse("not_allowed", "no wireframe to edit yet");
    if (input.baseWireframeId !== latest.id) {
      return refuse("conflict", `base ${input.baseWireframeId} is not the latest`, latest);
    }

    const valid = validateWireframe(input.spec);
    if (!valid.ok) return refuse("invalid_spec", `invalid spec: ${valid.errors[0]?.code}`);
    const shape = checkSameShape(latest.spec, valid.spec);
    if (!shape.ok) return refuse("invalid_spec", `not an edit of the base: ${shape.problem}`);
    // Saving the same spec again (a double click) creates nothing.
    if (JSON.stringify(valid.spec) === JSON.stringify(latest.spec)) {
      return { result: { ok: true, wireframe: latest } };
    }
    const items = artifacts.wireframes?.items ?? [];
    if (items.length >= MAX_WIREFRAME_VERSIONS) return refuse("limit", "20 versions");

    const version: WireframeVersion = {
      id: nextItemId("w", items),
      number: latest.number + 1,
      spec: valid.spec,
      author: "team",
      changeNote: "",
      createdAt: input.now,
    };
    const authorName = firstName(input.name);
    if (authorName) version.authorName = authorName;

    tx.set(
      projectPath,
      {
        artifacts: {
          wireframes: {
            items: [...items, version],
            updatedAt: input.now,
            version: (artifacts.wireframes?.version ?? 0) + 1,
          },
        },
      },
      { merge: true },
    );
    writeEvent(tx, ref, eventIds.wireframeVersion(version.id), {
      type: "wireframe_version",
      at: input.now,
      authorUid: input.uid,
      data: {
        author: "team",
        number: version.number,
        components: countComponents(version.spec),
        stage: project.stage,
      },
    });
    return { result: { ok: true, wireframe: version } };
  });
}
