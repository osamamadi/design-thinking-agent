import { notFound } from "next/navigation";
import { PrototypeLab } from "./PrototypeLab";

// Dev-only showcase of the Prototype and Test sections on fake data. Never served in production.
export default function DevPrototypePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <PrototypeLab />;
}
