import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Rubik } from "next/font/google";
import { Providers } from "@/components/Providers";
import { THEME_SCRIPT } from "@/components/shell/theme";
import { he } from "@/i18n/he";
import "./globals.css";

// Rubik: one variable family with Hebrew, Arabic and Latin, slightly rounded corners that feel
// warm without being childish. JetBrains Mono for code blocks only.
const rubik = Rubik({
  subsets: ["hebrew", "latin", "arabic"],
  variable: "--font-rubik",
  display: "swap",
});
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  title: he.app.name,
  description: he.app.description,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f5f1" },
    { media: "(prefers-color-scheme: dark)", color: "#14121c" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="he"
      dir="rtl"
      data-theme="light"
      suppressHydrationWarning
      className={`${rubik.variable} ${mono.variable} h-full antialiased`}
    >
      <head>
        {/* Sets data-theme before first paint: saved choice, else system preference. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
