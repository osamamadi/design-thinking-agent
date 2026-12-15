// Is the student's message mostly pasted? (pure; docs/simplify-contract.md, Track B 7). Used to
// tell the companion that the team brought real material, never to refuse the message.
import { looksPasted } from "@/lib/stage/student-input";
import { messageLength } from "./validate";

/** Share of the message that must come from a paste (client signal). */
export const PASTED_SHARE = 0.6;

export function isMostlyPasted(text: string, pasted: boolean, pastedLength: number): boolean {
  const length = messageLength(text);
  if (pasted && length > 0 && Math.min(pastedLength, length) / length >= PASTED_SHARE) return true;
  return looksPasted(text);
}
