import { notFound } from "next/navigation";
import { GamificationLab } from "./GamificationLab";

// Dev-only showcase. Never served in production builds.
export default function DevGamificationPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <GamificationLab />;
}
