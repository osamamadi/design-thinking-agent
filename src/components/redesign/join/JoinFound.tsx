"use client";

import { useId } from "react";
import { he } from "@/i18n/he";
import { BigButton } from "../BigButton";
import { Lede, Title } from "../Frame";

export interface JoinFoundProps {
  workshopName: string;
  code: string;
  onConfirm: () => void;
  onOther: () => void;
  pending?: boolean;
}

/**
 * Step 2: "we found it". The workshop's name is pinned on an index card, very large, so a
 * student sees at once whether it is their course. One button to go on, a quiet way back.
 */
export function JoinFound({ workshopName, code, onConfirm, onOther, pending }: JoinFoundProps) {
  const id = useId();
  const r = he.redesign.join;
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Title id={`${id}-title`}>{r.foundTitle}</Title>
        <Lede>{r.foundBody}</Lede>
      </div>

      <figure className="rd-tilt-c relative mx-1 mt-2 rounded-[6px] border border-line bg-paper px-6 pb-6 pt-8 shadow-note">
        <span aria-hidden className="rd-pin absolute -top-2 start-0 end-0 mx-auto size-5" />
        <p className="text-2xl font-bold leading-snug text-ink break-anywhere sm:text-3xl">
          <bdi>{workshopName}</bdi>
        </p>
        <figcaption className="mt-4 flex items-center gap-2 text-sm text-muted">
          {r.foundCode}
          <bdi dir="ltr" className="font-semibold tabular-nums tracking-wider text-ink">
            {`${code.slice(0, 3)} ${code.slice(3)}`}
          </bdi>
        </figcaption>
      </figure>

      <div className="flex flex-col gap-2">
        <BigButton
          onClick={onConfirm}
          loading={pending}
          loadingLabel={he.join.joining}
          className="w-full"
        >
          {r.foundConfirm}
        </BigButton>
        <BigButton variant="ghost" onClick={onOther} disabled={pending} className="w-full">
          {r.foundOther}
        </BigButton>
      </div>
    </div>
  );
}
