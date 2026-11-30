import { notFound } from "next/navigation";
import { WireframeLab } from "./WireframeLab";

// Dev-only showcase of the wireframe sketch and editor on sample specs. 404 in production.
export default function DevWireframePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <WireframeLab />;
}
