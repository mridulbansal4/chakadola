"use client";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export const THEME_KEY = "chakadola.theme";
export type Theme = "day-civic" | "night-command";

/** Inline pre-paint script: applies the persisted theme before hydration (no flash). */
export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="night-command"){document.documentElement.setAttribute("data-theme","night-command")}}catch(e){}`;

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("day-civic");

  useEffect(() => {
    setTheme(document.documentElement.getAttribute("data-theme") === "night-command" ? "night-command" : "day-civic");
  }, []);

  const toggle = () => {
    const next: Theme = theme === "night-command" ? "day-civic" : "night-command";
    setTheme(next);
    if (next === "night-command") document.documentElement.setAttribute("data-theme", next);
    else document.documentElement.removeAttribute("data-theme");
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* storage unavailable: theme still applies for this session */
    }
  };

  const night = theme === "night-command";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={night}
      className="press inline-flex h-9 items-center gap-2 rounded-pill border border-hairline bg-surface px-3.5 text-[13px] leading-5 font-medium text-ink hover:bg-chip"
    >
      {night ? (
        <Moon size={15} strokeWidth={1.75} aria-hidden="true" className="text-sky" />
      ) : (
        <Sun size={15} strokeWidth={1.75} aria-hidden="true" className="text-ink-icon" />
      )}
      <span>{night ? "Night command" : "Day civic"}</span>
    </button>
  );
}
