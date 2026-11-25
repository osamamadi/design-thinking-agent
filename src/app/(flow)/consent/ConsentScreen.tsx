"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import { useFlowActions } from "@/lib/hooks";
import { ConsentCard } from "@/components/flow/ConsentCard";
import { FlowFrame } from "@/components/flow/FlowFrame";
import { useFlowGate } from "@/components/flow/useFlowGate";

export function ConsentScreen() {
  const gate = useFlowGate("consent");
  const { saveConsent } = useFlowActions();
  const [saving, setSaving] = useState<"agree" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const choose = async (agreed: boolean) => {
    setSaving(agreed ? "agree" : "decline");
    setError(null);
    const result = await saveConsent(agreed);
    // On success the button keeps spinning: the user-doc listener moves the gate on to /join.
    if (!result.ok) {
      setSaving(null);
      setError(he.consent.saveError);
    }
  };

  return (
    <FlowFrame screen="consent" gate={gate} width="medium">
      <ConsentCard saving={saving} error={error} onChoose={(a) => void choose(a)} />
    </FlowFrame>
  );
}
