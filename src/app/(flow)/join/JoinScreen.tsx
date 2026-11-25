"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import type { FlowErrorCode } from "@/lib/types";
import { useFlowActions } from "@/lib/hooks";
import { FlowFrame } from "@/components/flow/FlowFrame";
import { JoinWorkshopForm } from "@/components/flow/JoinWorkshopForm";
import { useFlowGate } from "@/components/flow/useFlowGate";

function joinError(code: FlowErrorCode): string {
  if (code === "not_found" || code === "workshop_closed" || code === "unauthorized")
    return he.join.errors[code];
  return he.join.errors.other;
}

export function JoinScreen() {
  const gate = useFlowGate("workshop");
  const { joinWorkshop } = useFlowActions();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (code: string) => {
    setPending(true);
    setError(null);
    const result = await joinWorkshop(code);
    // On success the gate moves on to /team once the user doc carries the workshop.
    if (!result.ok) {
      setPending(false);
      setError(joinError(result.code));
    }
  };

  return (
    <FlowFrame screen="workshop" gate={gate}>
      <JoinWorkshopForm
        pending={pending}
        error={error}
        onEdit={() => setError(null)}
        onSubmit={(c) => void submit(c)}
      />
    </FlowFrame>
  );
}
