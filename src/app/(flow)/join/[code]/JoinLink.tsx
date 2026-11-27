"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { savePendingJoin } from "@/lib/flow/pending-join";
import { JoinLinkView } from "@/components/flow/JoinLinkView";

const JOIN_LINK_CODE = /^\d{6}$/;

/**
 * A valid code is saved as the pending join (only the 6 digits, sessionStorage) and the student
 * goes on to /join, where the flow takes over: signed out -> /sign-in, then onboarding / consent,
 * then /join submits it once. Already in a room -> the flow drops it and goes home.
 * Every navigation target here is a fixed internal path.
 */
export function JoinLink() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const valid = typeof code === "string" && JOIN_LINK_CODE.test(code);

  useEffect(() => {
    if (!valid) return;
    savePendingJoin(code);
    router.replace("/join");
  }, [valid, code, router]);

  return <JoinLinkView state={valid ? "opening" : "bad"} />;
}
