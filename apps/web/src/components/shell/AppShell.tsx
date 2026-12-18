"use client";
import type { ReactNode } from "react";
import { LiveProvider } from "@/components/live/LiveProvider";
import { Omnibox } from "./Omnibox";
import { Rail } from "./Rail";
import { TopBar } from "./TopBar";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <LiveProvider>
      <div className="flex h-dvh overflow-hidden bg-canvas text-ink">
        <Rail />
        <div className="relative flex min-w-0 flex-1 flex-col">
          <TopBar />
          <main id="main" tabIndex={0} aria-label="Workspace" className="atmosphere min-h-0 flex-1 overflow-y-auto px-5 pb-36 lg:px-8">
            {children}
          </main>
          <Omnibox />
        </div>
      </div>
    </LiveProvider>
  );
}
