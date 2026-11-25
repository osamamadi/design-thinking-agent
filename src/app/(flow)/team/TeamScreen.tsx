"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/i18n/he";
import type { FlowErrorCode } from "@/lib/types";
import { useAuth, useFlowActions, useMyTeam } from "@/lib/hooks";
import { FlowFrame } from "@/components/flow/FlowFrame";
import { TeamChooser } from "@/components/flow/TeamChooser";
import { TeamCodeReveal } from "@/components/flow/TeamCodeReveal";
import { useFlowGate } from "@/components/flow/useFlowGate";

type Side = "create" | "join";

function teamError(code: FlowErrorCode): string {
  return code === "forbidden" || code === "unknown" ? he.team.errors.other : he.team.errors[code];
}

export function TeamScreen() {
  // The name of the team this browser just opened: keeps /team open to show its code.
  const [created, setCreated] = useState<string | null>(null);
  const [pending, setPending] = useState<Side | null>(null);
  // Hold from the moment "open team" is pressed: the team listener can beat the POST response.
  const gate = useFlowGate("team", created !== null || pending === "create");
  const { user } = useAuth();
  const { team } = useMyTeam();
  const { createTeam, joinTeam } = useFlowActions();
  const router = useRouter();
  const [errors, setErrors] = useState<Record<Side, string | null>>({ create: null, join: null });

  const run = async (side: Side, value: string) => {
    setPending(side);
    setErrors({ create: null, join: null });
    const result = side === "create" ? await createTeam(value) : await joinTeam(value);
    if (!result.ok) {
      setPending(null);
      setErrors((e) => ({ ...e, [side]: teamError(result.code) }));
      return;
    }
    // Created: show the code. Joined: the gate sends the student home once the team arrives.
    if (side === "create") {
      setCreated(value);
      setPending(null);
    }
  };

  return (
    <FlowFrame screen="team" gate={gate} width={created ? "narrow" : "wide"}>
      {created ? (
        <TeamCodeReveal
          teamName={team?.name ?? created}
          code={team?.teamCode ?? null}
          onContinue={() => router.replace("/chat")}
        />
      ) : (
        <TeamChooser
          workshopName={user?.activeWorkshop?.name ?? ""}
          pending={pending}
          createError={errors.create}
          joinError={errors.join}
          onEdit={(side) => setErrors((e) => ({ ...e, [side]: null }))}
          onCreate={(name) => void run("create", name)}
          onJoin={(code) => void run("join", code)}
        />
      )}
    </FlowFrame>
  );
}
