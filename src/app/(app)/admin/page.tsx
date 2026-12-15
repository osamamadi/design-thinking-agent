import { redirect } from "next/navigation";
import { DEFAULT_WORKSHOP_ID } from "@/lib/flow/default-workshop";

// The admin lands straight in the one default workshop (docs/simplify-contract.md, Track A).
// DISABLED (docs/DISABLED-FEATURES.md): the workshop list (<AdminWorkshopsScreen /> from
// "./AdminWorkshopsScreen", with the "new workshop" form). Render it again to bring it back.
export default function AdminPage() {
  redirect(`/admin/workshops/${DEFAULT_WORKSHOP_ID}`);
}