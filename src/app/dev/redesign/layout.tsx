import { notFound } from "next/navigation";
import "./redesign.css";

// Redesign mocks (dev only). The .rd wrapper scopes the new tokens; nothing else in the app sees them.
export default function RedesignLayout({ children }: LayoutProps<"/dev/redesign">) {
  if (process.env.NODE_ENV === "production") notFound();
  return <div className="rd">{children}</div>;
}
