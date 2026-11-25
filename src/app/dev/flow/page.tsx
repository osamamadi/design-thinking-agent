import { notFound } from "next/navigation";
import { FlowLab } from "./FlowLab";

// Dev-only showcase of the Phase 3 screens on fake data. Never served in production builds.
export default function DevFlowPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <FlowLab />;
}
