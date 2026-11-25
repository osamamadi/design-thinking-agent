import {
  CloudLightning,
  Footprints,
  HeartHandshake,
  Scale,
  Shovel,
  Target,
  type LucideIcon,
} from "lucide-react";
import type { BadgeId } from "@/lib/types";

export interface BadgeMeta {
  icon: LucideIcon;
  /** Tailwind classes for the unlocked sticker. */
  fill: string;
  ink: string;
}

// Stage badges wear the colour of the stage whose thinking they reward:
// define = orange target, divergent ideation = gold storm cloud, convergent = green scale.
export const badgeMeta: Record<BadgeId, BadgeMeta> = {
  "first-answer": { icon: Footprints, fill: "bg-stage-diverge", ink: "text-on-note" },
  "ten-messages": { icon: Shovel, fill: "bg-stage-test", ink: "text-on-note" },
  "empathy-explorer": { icon: HeartHandshake, fill: "bg-stage-empathy", ink: "text-on-note" },
  "problem-defined": { icon: Target, fill: "bg-stage-define", ink: "text-on-note" },
  "idea-storm": { icon: CloudLightning, fill: "bg-stage-diverge", ink: "text-on-note" },
  "reasoned-decision": { icon: Scale, fill: "bg-stage-converge", ink: "text-on-note" },
};
