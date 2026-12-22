"use client";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export const THEME_KEY = "chakadola.theme";
export const PWA_THEME_KEY = "chakadola:theme";
export type Theme = "day-civic" | "night-command";

/** Inline pre-paint script: applies the persisted theme before hydration (no flash). */
export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}")||localStorage.getItem("${PWA_THEME_KEY}");if(t==="night-command"){document.documentElement.setAttribute("data-theme","night-command")}}catch(e){}`;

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
      localStorage.setItem(PWA_THEME_KEY, next);
    } catch {
      /* storage unavailable: theme still applies for this session */
    }
  };

  const night = theme === "night-command";

  return (
    <button
      type="button"
      onClick={toggle}
      title={night ? "Switch to Day civic" : "Switch to Night command"}
      className="press inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-2 rounded-pill border border-hairline bg-surface px-2.5 text-[13px] leading-5 font-medium whitespace-nowrap text-ink hover:bg-chip hover:text-ink-black sm:h-9 sm:min-h-[36px] sm:min-w-[36px] sm:px-3.5"
    >
      {night ? (
        <Moon size={16} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />
      ) : (
        <Sun size={16} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />
      )}
      <span className="sr-only sm:not-sr-only sm:inline-grid sm:place-items-center sm:whitespace-nowrap">
        <span className="col-start-1 row-start-1 hidden sm:inline sm:invisible" aria-hidden="true">
          Night command
        </span>
        <span className="col-start-1 row-start-1 hidden sm:inline sm:invisible" aria-hidden="true">
          Day civic
        </span>
        <span className="col-start-1 row-start-1">{night ? "Night command" : "Day civic"}</span>
      </span>
      <span className="sr-only"> - switch to {night ? "Day civic" : "Night command"}</span>
    </button>
  );
}
