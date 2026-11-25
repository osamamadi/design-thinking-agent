"use client";

import { motion } from "framer-motion";
import { useAuth } from "@/lib/hooks";
import { page } from "@/components/motion";
import { TopBar } from "@/components/shell/TopBar";
import { ContinueCard } from "@/components/home/ContinueCard";
import { Greeting } from "@/components/home/Greeting";
import { ProgressSummary } from "@/components/home/ProgressSummary";
import { StartNewCard } from "@/components/home/StartNewCard";
import { useTeamProjectList } from "./useTeamProjectList";

export function HomeScreen() {
  const { user } = useAuth();
  const { status, projects: conversations } = useTeamProjectList();
  const loading = status === "loading";
  const latest = conversations[0] ?? null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <TopBar className="lg:hidden" />
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <motion.div
          variants={page}
          initial="hidden"
          animate="show"
          className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 pb-12 pt-8 sm:px-8 lg:pt-14"
        >
          <Greeting name={user?.displayName ?? null} loading={!user} />
          <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_17rem] md:items-start">
            <ContinueCard conversation={status === "error" ? null : latest} loading={loading} />
            <StartNewCard />
          </div>
          <ProgressSummary
            user={user}
            conversations={conversations}
            status={status}
            onRetry={() => window.location.reload()}
          />
        </motion.div>
      </div>
    </div>
  );
}
