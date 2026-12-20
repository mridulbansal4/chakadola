"use client";

import { Activity, BarChart3, HeartPulse, ScanEye } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { KeyboardEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { PageHeading } from "@/components/ui/Card";
import { PillLink } from "@/components/ui/Pill";
import { AtlsVoiceAuditionStrip } from "./AtlsVoiceAuditionStrip";
import { ImuOscilloscopeTab } from "./ImuOscilloscopeTab";
import { SurvivalStagingTab } from "./SurvivalStagingTab";
import { type ClipId, VISION_CLIPS, type VisionTabId } from "./vision-types";
import { YoloStudioTab } from "./YoloStudioTab";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

const TABS: ReadonlyArray<{ id: VisionTabId; label: string; icon: ReactNode }> = [
  { id: "yolo", label: "YOLO11 & optical-flow studio", icon: <ScanEye {...ICON} className="text-ink-icon" /> },
  { id: "imu", label: "1D-TCN sensor & pothole lab", icon: <Activity {...ICON} className="text-ink-icon" /> },
  { id: "survival", label: "Survival hazard & staging ML", icon: <HeartPulse {...ICON} className="text-ink-icon" /> },
];

export function VisionLabView() {
  const [activeTab, setActiveTab] = useState<VisionTabId>("yolo");
  const [initialClip, setInitialClip] = useState<ClipId>("A");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get("tab")?.toLowerCase();
    if (t === "yolo" || t === "imu" || t === "survival") {
      setActiveTab(t);
    } else if (t === "staging") {
      setActiveTab("survival");
    }
    const clipParam = sp.get("clip")?.toUpperCase();
    if (clipParam && VISION_CLIPS.some((c) => c.id === clipParam)) {
      setInitialClip(clipParam as ClipId);
    }
  }, []);

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % TABS.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = TABS.length - 1;

    if (nextIdx >= 0) {
      e.preventDefault();
      const target = TABS[nextIdx]!;
      setActiveTab(target.id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div className="flex flex-col">
      <PageHeading
        title="Vision & ML lab"
        lede="Live YOLO11n ONNX video kinematics, 22.6 KB 1D-TCN sensor oscilloscope, and Golden-Hour survival models"
      >
        <PillLink href="/benchmarks" tone="chip" size="sm" icon={<BarChart3 {...ICON} className="text-ink-icon" />}>
          Rule 02 benchmarks
        </PillLink>
      </PageHeading>

      {/* 3-Tab Segmented Pill Bar (0px hover movement, calm tonal surface highlight) */}
      <div
        role="tablist"
        aria-label="Vision and machine learning workbenches"
        className="mb-6 inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-pill bg-chip p-1"
      >
        {TABS.map((tab, idx) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`vision-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`vision-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`press inline-flex h-10 cursor-pointer items-center gap-2 rounded-pill px-4 text-sm whitespace-nowrap ${
                selected
                  ? "bg-surface font-[540] text-ink shadow-card"
                  : "bg-transparent font-medium text-ink-2 hover:bg-surface-subtle hover:text-ink"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Single Active Workbench Panel (critically damped cross-fade, zero vertical crowding) */}
      <motion.div
        key={activeTab}
        id={`vision-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`vision-tab-${activeTab}`}
        initial={reducedMotion ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reducedMotion ? { duration: 0 } : { type: "spring", bounce: 0, duration: 0.32 }}
        className="min-w-0"
      >
        {activeTab === "yolo" ? <YoloStudioTab initialClipId={initialClip} /> : null}
        {activeTab === "imu" ? <ImuOscilloscopeTab /> : null}
        {activeTab === "survival" ? <SurvivalStagingTab /> : null}
      </motion.div>

      {/* Tier-1 Offline 4-Language ATLS Voice Bank Audition Strip */}
      <AtlsVoiceAuditionStrip />
    </div>
  );
}
