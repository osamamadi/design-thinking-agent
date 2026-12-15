import { redirect } from "next/navigation";

// DISABLED (docs/DISABLED-FEATURES.md): every student is in the one default workshop, so /join
// is not reachable any more. To turn it back on, render <JoinScreen /> from "./JoinScreen" again.
export default function JoinPage() {
  redirect("/");
}