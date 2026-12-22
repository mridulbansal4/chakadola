"use client";

import { Activity, BarChart3, HeartPulse, ScanEye } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { KeyboardEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { PageHeading } from "@/components/ui/Card";
import { PillLink } from "@/components/ui/Pill";
import { AtlsVoiceAuditionStrip } from "./AtlsVoiceAuditionStrip";
import { ImuOscilloscopeTab } from "./ImuOscilloscopeTab";
import { KavachHardwareDrawer } from "./KavachHardwareDrawer";
import { SurvivalStagingTab } from "./SurvivalStagingTab";
import {
  type ClipId,
  VISION_CLIPS,
  type VisionInspectionResponse,
  type VisionTabId,
} from "./vision-types";
import { YoloStudioTab } from "./YoloStudioTab";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

const TABS: ReadonlyArray<{ id: VisionTabId; label: string; icon: ReactNode }> = [
  { id: "yolo", label: "YOLO11 & optical-flow studio", icon: <ScanEye {...ICON} className="text-ink-icon" /> },
  { id: "imu", label: "1D-TCN sensor & pothole lab", icon: <Activity {...ICON} className="text-ink-icon" /> },
  { id: "survival", label: "Survival hazard & staging ML", icon: <HeartPulse {...ICON} className="text-ink-icon" /> },
];

export function VisionLabView() {
  const [activeTab, setActiveTab] = useState<VisionTabId>("yolo");
  const [visitedTabs, setVisitedTabs] = useState<Record<VisionTabId, boolean>>({
    yolo: true,
    imu: false,
    survival: false,
  });
  const [initialClip, setInitialClip] = useState<ClipId>("A");
  const [latestInspection, setLatestInspection] = useState<VisionInspectionResponse | null>(null);
  const [activeIncidentId, setActiveIncidentId] = useState<string | null>(null);

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const reducedMotion = useReducedMotion();

  const selectTab = (tabId: VisionTabId) => {
    setActiveTab(tabId);
    setVisitedTabs((prev) => (prev[tabId] ? prev : { ...prev, [tabId]: true }));
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncFromUrl = () => {
      const sp = new URLSearchParams(window.location.search);
      const t = sp.get("tab")?.toLowerCase();
      if (t === "yolo" || t === "imu" || t === "survival") {
        selectTab(t);
      } else if (t === "staging") {
        selectTab("survival");
      }
      const clipParam = sp.get("clip")?.toUpperCase();
      if (clipParam && VISION_CLIPS.some((c) => c.id === clipParam)) {
        setInitialClip(clipParam as ClipId);
      }
      if (window.location.hash === "#kavach") {
        const el = document.getElementById("kavach");
        el?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
      }
    };
    syncFromUrl();
    window.addEventListener("hashchange", syncFromUrl);
    window.addEventListener("popstate", syncFromUrl);
    return () => {
      window.removeEventListener("hashchange", syncFromUrl);
      window.removeEventListener("popstate", syncFromUrl);
    };
  }, [reducedMotion]);

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % TABS.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = TABS.length - 1;

    if (nextIdx >= 0) {
      e.preventDefault();
      const target = TABS[nextIdx]!;
      selectTab(target.id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div className="flex flex-col">
      <PageHeading
        title="Vision & ML lab"
        lede="Live YOLO11n ONNX video kinematics, 22.6 KB 1D-TCN sensor oscilloscope, and Golden-Hour survival models"
      >
        <PillLink
          href="/benchmarks"
          tone="chip"
          size="sm"
          className="min-h-[44px] sm:min-h-[36px]"
          icon={<BarChart3 {...ICON} className="text-ink-icon" />}
        >
          Rule 02 benchmarks
        </PillLink>
      </PageHeading>

      {/* 3-Tab Segmented Pill Bar (single-row scroll on 390px mobile, 0px hover movement) */}
      <div
        role="tablist"
        aria-label="Vision and machine learning workbenches"
        className="mb-6 flex w-full max-w-full items-center gap-1 overflow-x-auto overscroll-contain rounded-pill bg-chip p-1 sm:inline-flex sm:w-fit"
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
              onClick={() => selectTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`press inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-pill px-4 text-sm whitespace-nowrap sm:h-10 sm:min-h-0 ${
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

      {/* Persistent Visited Workbench Panels (preserves uploaded .mp4 & timeline across tab switches) */}
      {TABS.map((tab) => {
        const isSelected = activeTab === tab.id;
        if (!visitedTabs[tab.id]) return null;
        return (
          <motion.div
            key={tab.id}
            id={`vision-panel-${tab.id}`}
            role="tabpanel"
            aria-labelledby={`vision-tab-${tab.id}`}
            hidden={!isSelected}
            initial={reducedMotion ? false : { opacity: 0, y: 4 }}
            animate={isSelected ? { opacity: 1, y: 0 } : { opacity: 0, y: 0 }}
            transition={reducedMotion ? { duration: 0 } : { type: "spring", bounce: 0, duration: 0.32 }}
            className={isSelected ? "min-w-0" : "hidden"}
          >
            {tab.id === "yolo" ? (
              <YoloStudioTab
                initialClipId={initialClip}
                isVisible={isSelected}
                onInspectionChange={setLatestInspection}
                onIncidentDispatched={setActiveIncidentId}
              />
            ) : null}
            {tab.id === "imu" ? <ImuOscilloscopeTab /> : null}
            {tab.id === "survival" ? <SurvivalStagingTab inspectedMoi={latestInspection} /> : null}
          </motion.div>
        );
      })}

      {/* F-16 ₹690 Kavach-Tag & ₹1,450 Rakshak-Box Open-Hardware BOM & Live CHK1 2G Wire Inspector */}
      <KavachHardwareDrawer />

      {/* Tier-1 Offline 4-Language ATLS Voice Bank Audition + Live API-04 Red-Team Bench */}
      <AtlsVoiceAuditionStrip
        activeIncidentId={activeIncidentId}
        onIncidentEnsured={setActiveIncidentId}
        onIncidentReset={() => setActiveIncidentId(null)}
      />
    </div>
  );
}
