import { notFound } from "next/navigation";
import { AdminMock } from "./AdminMock";

// Dev-only redesign mock on fake data (docs/redesign-contract.md). Never served in production.
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <AdminMock />;
}
