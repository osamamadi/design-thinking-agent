"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import { Bubble } from "@/components/redesign/chat/Bubble";
import { ChatTop } from "@/components/redesign/chat/ChatTop";
import { Composer } from "@/components/redesign/chat/Composer";
import { WorkBoard } from "@/components/redesign/chat/WorkBoard";
import { WorkPanel } from "@/components/redesign/chat/WorkPanel";
import { RdEmpty, RdError } from "@/components/redesign/States";
import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";
import { DevBar, stateChoice, type ViewState } from "../DevBar";
import { ME, MEMBERS, MESSAGES, mockArtifacts } from "../mocks";
import { dev } from "../strings";

const ARTIFACTS = mockArtifacts("chosen", false);

/** /dev/redesign/chat: the team chat, "our work" beside it (md+) or as a bottom sheet (phones). */
export function ChatMock() {
  const [state, setState] = useState<ViewState>("default");
  const [work, setWork] = useState<"closed" | "open">("closed");
  const open = work === "open";
  const status = state === "loading" ? "loading" : state === "error" ? "error" : "ready";

  return (
    <div className="flex h-dvh flex-col">
      <DevBar
        state={stateChoice(state, setState)}
        extra={{
          label: dev.work,
          value: work,
          onChange: setWork,
          options: (["closed", "open"] as const).map((k) => ({ key: k, label: dev.workStates[k] })),
        }}
      />
      <div className="flex min-h-0 flex-1">
        <main className="relative flex min-w-0 flex-1 flex-col">
          <ChatTop
            teamName="הנווטים"
            members={MEMBERS}
            stage="ideate-convergent"
            loading={state === "loading"}
            workOpen={open}
            workUnread={!open}
            onToggleWork={() => setWork(open ? "closed" : "open")}
          />
          <div className="rd-dots scrollbar-thin min-h-0 flex-1 overflow-y-auto px-4">
            <div className="mx-auto flex min-h-full w-full max-w-[46rem] flex-col py-8">
              {state === "loading" ? (
                <LoadingRegion label={he.common.loading} className="flex flex-col gap-8">
                  <Skeleton className="h-28 w-5/6 rounded-lg" />
                  <Skeleton className="h-16 w-2/3 self-end rounded-md" />
                  <Skeleton className="h-24 w-4/5 rounded-lg" />
                </LoadingRegion>
              ) : state === "error" ? (
                <RdError
                  title={he.chat.loadError}
                  onRetry={() => setState("default")}
                  className="my-auto"
                />
              ) : state === "empty" ? (
                <RdEmpty title={he.chat.emptyTitle} body={he.chat.emptyBody} className="my-auto" />
              ) : (
                <ol aria-label={he.chat.messagesLabel} className="flex flex-col gap-7">
                  {MESSAGES.map((m, i) => {
                    const prev = MESSAGES[i - 1];
                    const author = MEMBERS.find((x) => x.uid === m.authorUid);
                    return (
                      <Bubble
                        key={m.id}
                        message={m}
                        mine={m.authorUid === ME}
                        authorName={author?.name}
                        authorSeed={m.authorUid}
                        showAuthor={!prev || prev.role !== m.role || prev.authorUid !== m.authorUid}
                      />
                    );
                  })}
                </ol>
              )}
            </div>
          </div>
          <div className="shrink-0 border-t border-line bg-paper/95 px-4 pb-4 pt-3">
            <Composer disabled={state === "loading" || state === "error"} />
          </div>
        </main>
        <WorkPanel open={open} onClose={() => setWork("closed")}>
          <WorkBoard
            status={status}
            artifacts={state === "empty" ? {} : ARTIFACTS}
            onRetry={() => setState("default")}
          />
        </WorkPanel>
      </div>
    </div>
  );
}
