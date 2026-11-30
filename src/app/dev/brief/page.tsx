import { notFound } from "next/navigation";
import { BriefLab } from "./BriefLab";

// Dev-only showcase of the customer brief on fake data. Never served in production builds.
export default function DevBriefPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <BriefLab />;
}
