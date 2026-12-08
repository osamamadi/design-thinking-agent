"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import type { FlowErrorCode } from "@/lib/types";
import { useFlowActions, usePendingJoin } from "@/lib/hooks";
import { WrongAccountNote } from "@/components/flow/AccountBar";
import { FlowFrame } from "@/components/flow/FlowFrame";
import { JoinWorkshopForm } from "@/components/flow/JoinWorkshopForm";
import { lockoutFrom, type Lockout } from "@/components/flow/Lockout";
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
  const [lockout, setLockout] = useState<Lockout | null>(null);

  const submit = async (code: string) => {
    setPending(true);
    setError(null);
    setLockout(null);
    const result = await joinWorkshop(code);
    // On success the gate moves on to /team once the user doc carries the workshop.
    if (!result.ok) {
      setPending(false);
      if (result.code === "too_many_attempts") setLockout(lockoutFrom(result.retryAfterSec));
      else setError(joinError(result.code));
    }
    return result;
  };
  // A code from a join link (/join/<code>) is submitted once, automatically.
  usePendingJoin(submit, gate === "show");

  return (
    <FlowFrame screen="workshop" gate={gate}>
      <JoinWorkshopForm
        pending={pending}
        error={error}
        lockout={lockout}
        onEdit={() => setError(null)}
        onSubmit={(c) => void submit(c)}
      />
      <WrongAccountNote />
    </FlowFrame>
  );
}
