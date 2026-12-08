import { notFound } from "next/navigation";
import { EndLab } from "./EndLab";

// Dev-only showcase of the end screen and questionnaire on fake data. Never served in production.
export default function DevEndPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <EndLab />;
}
