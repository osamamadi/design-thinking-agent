"use client";

import { QUESTIONNAIRE } from "@/lib/questionnaire/items";
import { useMyTeam, useProject, useQuestionnaire } from "@/lib/hooks";
import { EndView } from "@/components/end/EndView";
import { FlowFrame } from "@/components/flow/FlowFrame";
import { useFlowGate } from "@/components/flow/useFlowGate";


/**
 * /end: the summary and the questionnaire. A student whose workshop was closed is sent here by the
 * flow gate (and cannot leave); a student in Test opens it from "Finish and see the summary" while
 * the workshop is open (`hold`: the gate keeps it for a "ready" student too). Admins and students
 * without a team are sent away by the gate, as on /chat.
 */
export function EndScreen() {
  const gate = useFlowGate("end", true);
  const { status: teamStatus, team } = useMyTeam();
  const { status: projectStatus, project } = useProject(team?.projectId);
  const questionnaire = useQuestionnaire();
  const status =
    teamStatus === "error" || projectStatus === "error"
      ? "error"
      : teamStatus === "loading" || projectStatus === "loading" || (team && !project)
        ? "loading"
        : "ready";

  return (
    <FlowFrame screen="end" gate={gate} width="page">
      <EndView
        status={status}
        team={team}
        project={project}
        closed={team?.workshopClosed === true}
        questionnaire={{ definition: QUESTIONNAIRE, state: questionnaire }}
        onRetry={() => window.location.reload()}
      />
    </FlowFrame>
  );
}
