import { notFound } from "next/navigation";
import { ArtifactsLab } from "./ArtifactsLab";

// Dev-only showcase of the "our work" panel on fake data. Never served in production builds.
export default function DevArtifactsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ArtifactsLab />;
}
