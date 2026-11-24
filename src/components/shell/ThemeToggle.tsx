"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { he } from "@/i18n/he";
import { IconButton } from "@/components/ui/IconButton";
import { applyTheme, readTheme, type Theme } from "./theme";

// data-theme on <html> is the source of truth; observe it so every toggle stays in sync.
function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}

export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore<Theme>(subscribe, readTheme, () => "light");
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <IconButton
      aria-label={next === "dark" ? he.shell.themeToDark : he.shell.themeToLight}
      onClick={() => applyTheme(next)}
      className={className}
    >
      {theme === "dark" ? <Sun aria-hidden /> : <Moon aria-hidden />}
    </IconButton>
  );
}
