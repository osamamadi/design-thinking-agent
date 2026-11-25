import { AdminTeamScreen } from "./TeamScreen";

// Client shell; the id is read with useParams (the (app) layout already wraps pages in Suspense).
export default function AdminTeamPage() {
  return <AdminTeamScreen />;
}
