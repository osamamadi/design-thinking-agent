"use client";

import { useState } from "react";
import { he } from "@/i18n/he";
import { BrandBar, Sheet, Wall } from "@/components/redesign/Frame";
import { StepNotes } from "@/components/redesign/join/StepNotes";
import { CreateRoom } from "@/components/redesign/rooms/CreateRoom";
import { RoomsBoard } from "@/components/redesign/rooms/RoomsBoard";
import { DevBar, stateChoice, type ViewState } from "../DevBar";
import { ROOMS, WORKSHOP_NAME } from "../mocks";
import { dev } from "../strings";

type View = "list" | "open" | "wrong" | "create";

/** /dev/redesign/rooms: rooms as big rows, a password inline, "new room" as its own sheet. */
export function RoomsMock() {
  const [state, setState] = useState<ViewState>("default");
  const [view, setView] = useState<View>("list");
  const [openId, setOpenId] = useState<string | null>(null);

  // The dev switch "password open / wrong" opens the first free room.
  const shownOpen = view === "open" || view === "wrong" ? (openId ?? "r1") : openId;
  const status = state === "loading" ? "loading" : state === "error" ? "error" : "ready";

  return (
    <div className="flex min-h-dvh flex-col">
      <DevBar
        state={stateChoice(state, setState)}
        extra={{
          label: dev.roomsView,
          value: view,
          onChange: (v) => {
            setView(v);
            setOpenId(v === "open" || v === "wrong" ? "r1" : null);
          },
          options: (["list", "open", "wrong", "create"] as const).map((k) => ({
            key: k,
            label: dev.roomsViews[k],
          })),
        }}
      />
      <main className="relative flex flex-1 flex-col overflow-hidden">
        <Wall notes />
        <BrandBar />
        <div className="relative flex flex-1 flex-col items-center gap-6 px-4 pb-16 pt-4 sm:pt-10">
          <div className="w-full max-w-2xl">
            <StepNotes current="team" />
          </div>
          {view === "create" && state === "default" ? (
            <Sheet>
              <CreateRoom onBack={() => setView("list")} />
            </Sheet>
          ) : (
            <Sheet width="medium" flush>
              <RoomsBoard
                workshopName={WORKSHOP_NAME}
                status={status}
                rooms={state === "empty" ? [] : ROOMS}
                openId={shownOpen}
                onOpen={(id) => {
                  setOpenId(id);
                  if (view !== "list") setView("list");
                }}
                joinError={
                  view === "wrong" ? { teamId: "r1", message: he.team.errors.wrong_password } : null
                }
                onNewRoom={() => setView("create")}
                onRefresh={() => setState("default")}
              />
            </Sheet>
          )}
        </div>
      </main>
    </div>
  );
}
