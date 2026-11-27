"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import { BigButton } from "@/components/redesign/BigButton";
import { BrandBar, Sheet, Wall } from "@/components/redesign/Frame";
import { RdEmpty, RdError, RdLoading } from "@/components/redesign/States";
import { JoinCode } from "@/components/redesign/join/JoinCode";
import { JoinFound } from "@/components/redesign/join/JoinFound";
import { StepNotes } from "@/components/redesign/join/StepNotes";
import { DevBar, stateChoice, type ViewState } from "../DevBar";
import { JOIN_CODE, WORKSHOP_NAME } from "../mocks";
import { dev } from "../strings";

type Step = "code" | "wrong" | "found";

/** /dev/redesign/join: the code on a post-it, then "we found it" with the workshop's name. */
export function JoinMock() {
  const [state, setState] = useState<ViewState>("default");
  const [step, setStep] = useState<Step>("code");
  const [code, setCode] = useState(JOIN_CODE);

  let body: React.ReactNode;
  if (state === "loading") body = <RdLoading rows={1} />;
  else if (state === "error")
    body = <RdError title={he.flow.loadError} onRetry={() => setState("default")} />;
  else if (state === "empty")
    // Empty here = the join link held no code (the real "bad link" screen).
    body = (
      <RdEmpty
        title={he.join.link.badTitle}
        body={he.join.link.badBody}
        action={
          <BigButton onClick={() => setState("default")}>{he.join.link.manualEntry}</BigButton>
        }
      />
    );
  else if (step === "found")
    body = (
      <JoinFound
        workshopName={WORKSHOP_NAME}
        code={code || JOIN_CODE}
        onConfirm={() => undefined /* TODO(developer): continue to /team */}
        onOther={() => {
          setCode("");
          setStep("code");
        }}
      />
    );
  else
    body = (
      <JoinCode
        code={code}
        onCode={(c) => {
          setCode(c);
          if (step === "wrong") setStep("code");
        }}
        pending={false}
        error={step === "wrong" ? he.join.errors.not_found : null}
        onSubmit={() => setStep("found")}
      />
    );

  return (
    <div className="flex min-h-dvh flex-col">
      <DevBar
        state={stateChoice(state, setState)}
        extra={{
          label: dev.joinStep,
          value: step,
          onChange: setStep,
          options: [
            { key: "code", label: dev.joinSteps.code },
            { key: "wrong", label: dev.joinSteps.wrong },
            { key: "found", label: dev.joinSteps.found },
          ],
        }}
      />
      <main className="relative flex flex-1 flex-col overflow-hidden">
        <Wall notes />
        <BrandBar />
        <div className="relative flex flex-1 flex-col items-center gap-6 px-4 pb-16 pt-4 sm:pt-10">
          <div className="w-full max-w-lg">
            <StepNotes current="workshop" />
          </div>
          <Sheet>{body}</Sheet>
        </div>
      </main>
    </div>
  );
}
