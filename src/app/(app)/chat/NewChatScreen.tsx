"use client";

// TEMPORARY STUB (phase 3, agent A): /chat used to start a new conversation. A team now has one
// project, created with the team, so this only forwards to the team's project chat. Agent C
// replaces /chat with the team project chat (and removes /chat/[id]).
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/i18n/he";
import { useMyTeam } from "@/lib/hooks";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageSkeleton } from "@/components/shell/AppShell";

export function NewChatScreen() {
  const { status, team } = useMyTeam();
  const router = useRouter();

  useEffect(() => {
    if (team?.projectId) router.replace(`/chat/${team.projectId}`);
  }, [team, router]);

  if (status === "error") {
    return <ErrorState title={he.errors.unknown} onRetry={() => window.location.reload()} />;
  }
  if (status === "loading" || team) return <PageSkeleton />;
  return <EmptyState title={he.shell.noConversations} />;
}
