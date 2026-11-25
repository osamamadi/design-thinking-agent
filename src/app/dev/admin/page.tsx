import { notFound } from "next/navigation";
import { AdminLab } from "./AdminLab";

// Dev-only showcase of the admin views on fake data. Never served in production builds.
export default function DevAdminPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <AdminLab />;
}
