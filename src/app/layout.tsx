import type { Metadata } from "next";
import "./globals.css";

// Placeholder shell from Team Lead (S0). ui-designer replaces fonts, theme script and providers.
export const metadata: Metadata = {
  title: "Design Thinking Agent",
  description: "Design Thinking Agent",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="he" dir="rtl" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
