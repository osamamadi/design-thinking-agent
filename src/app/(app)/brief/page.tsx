import { redirect } from "next/navigation";

// DISABLED (docs/DISABLED-FEATURES.md): the project brief is hidden. To turn it back on, render
// <BriefScreen /> from "./BriefScreen" again (fix the two brief bugs listed there first).
export default function BriefPage() {
  redirect("/chat");
}