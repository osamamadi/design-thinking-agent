"use client";

import { useMemo } from "react";
import {
  ArrowLeftRight,
  Clipboard,
  Cpu,
  Hand,
  Lightbulb,
  MessageSquare,
  PlayCircle,
  Save,
  ThumbsDown,
  type LucideIcon,
} from "lucide-react";
import { he } from "@/i18n/he";
import {
  STAGES,
  type EventType,
  type EventValue,
  type ProjectEvent,
  type StageId,
  type TeamMember,
} from "@/lib/types";
import { EmptyState } from "@/components/ui/EmptyState";
import { cx } from "@/components/ui/cx";
import { shortStamp } from "./time";

export interface EventsTimelineProps {
  events: ProjectEvent[];
  members: Pick<TeamMember, "uid" | "name">[];
}

const ICONS: Record<EventType, LucideIcon> = {
  message_sent: MessageSquare,
  stage_transition: ArrowLeftRight,
  transition_suggested: Lightbulb,
  transition_declined: ThumbsDown,
  shortcut_request: Hand,
  artifact_saved: Save,
  brief_saved: Clipboard,
  brief_origin_asked: Lightbulb,
  model_usage: Cpu,
  session_start: PlayCircle,
  wireframe_version: Save,
  text_warning: Hand,
  questionnaire_submitted: Clipboard,
};

/** Research signals worth spotting while scanning get a tint; plain messages stay quiet. */
const LOUD: Partial<Record<EventType, string>> = {
  shortcut_request: "bg-stage-define-soft text-stage-define-ink",
  stage_transition: "bg-primary-soft text-primary-ink",
  artifact_saved: "bg-stage-empathy-soft text-stage-empathy-ink",
};

const isStage = (v: EventValue | undefined): v is StageId =>
  typeof v === "string" && (STAGES as readonly string[]).includes(v);
const stage = (v: EventValue | undefined) => (isStage(v) ? he.stages[v].label : "");
const num = (v: EventValue | undefined) => (typeof v === "number" ? v : null);

/** The key data of each event in one short Hebrew line (never raw JSON). */
function summary(e: ProjectEvent): string {
  const d = e.data;
  const x = he.admin.eventData;
  const parts: string[] = [];
  switch (e.type) {
    case "message_sent": {
      if (stage(d.stage)) parts.push(x.inStage(stage(d.stage)));
      const len = num(d.length);
      if (len !== null) parts.push(x.chars(len));
      const pasted = num(d.pastedLength);
      if (d.pasted === true && pasted) parts.push(x.pasted(pasted));
      break;
    }
    case "stage_transition":
      if (isStage(d.from) && isStage(d.to))
        parts.push(he.admin.transitionLabel(stage(d.from), stage(d.to)));
      if (d.initiatedBy === "agent" || d.initiatedBy === "student")
        parts.push(he.admin.initiatedBy[d.initiatedBy]);
      if (num(d.messagesInStage) !== null)
        parts.push(he.admin.messagesInStage(num(d.messagesInStage) ?? 0));
      break;
    case "transition_suggested":
    case "transition_declined":
      if (stage(d.to)) parts.push(x.to(stage(d.to)));
      break;
    case "shortcut_request":
      parts.push(x.asked(he.admin.shortcutKinds[String(d.kind)] ?? he.admin.shortcutKinds.other));
      if (stage(d.stage)) parts.push(x.inStage(stage(d.stage)));
      break;
    case "artifact_saved":
      parts.push(he.admin.artifactTypes[String(d.type)] ?? String(d.type ?? ""));
      if (num(d.version) !== null) parts.push(x.version(num(d.version) ?? 0));
      break;
    case "session_start":
      if (stage(d.stage)) parts.push(x.inStage(stage(d.stage)));
      break;
  }
  return parts.filter(Boolean).join(", ");
}

/** Oldest first, like the transcript: one line per event, actor + what happened + when. */
export function EventsTimeline({ events, members }: EventsTimelineProps) {
  const names = useMemo(() => new Map(members.map((m) => [m.uid, m.name])), [members]);
  if (events.length === 0) {
    return <EmptyState compact title={he.admin.eventsEmpty} />;
  }
  return (
    <ol aria-label={he.admin.eventsLabel} className="flex flex-col divide-y divide-line">
      {events.map((e) => {
        // A pasted message is a signal of its own: clipboard icon, define tint.
        const pasted = e.type === "message_sent" && e.data.pasted === true;
        const Icon = pasted ? Clipboard : ICONS[e.type];
        // "The companion suggested..." already names its actor.
        const actor = e.authorUid
          ? (names.get(e.authorUid) ?? he.admin.unknownMember)
          : e.type === "transition_suggested"
            ? null
            : he.admin.companionActor;
        const detail = summary(e);
        return (
          <li key={e.id} className="flex items-start gap-3 py-3">
            <span
              aria-hidden
              className={cx(
                "mt-0.5 grid size-8 shrink-0 place-items-center rounded-full",
                pasted ? LOUD.shortcut_request : (LOUD[e.type] ?? "bg-surface-2 text-muted"),
              )}
            >
              <Icon className="size-4" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="font-semibold text-ink">{he.admin.eventTypes[e.type]}</span>
                {actor && <bdi className="text-muted break-anywhere">{actor}</bdi>}
              </p>
              {detail && <p className="text-sm text-muted break-anywhere">{detail}</p>}
            </div>
            <time
              dateTime={new Date(e.at).toISOString()}
              className="shrink-0 pt-0.5 text-xs tabular-nums text-faint"
            >
              {shortStamp(e.at)}
            </time>
          </li>
        );
      })}
    </ol>
  );
}
