import { WorkshopScreen } from "./WorkshopScreen";

// Client shell; the id is read with useParams (the (app) layout already wraps pages in Suspense).
export default function AdminWorkshopPage() {
  return <WorkshopScreen />;
}
