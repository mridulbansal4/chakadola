import type { Metadata } from "next";
import { LandingView } from "@/components/landing/LandingView";

export const metadata: Metadata = {
  title: {
    absolute: "CHAKADOLA (ଚକାଡୋଳା) · Unblinking Golden-Hour Trauma OS",
  },
  description:
    "Autonomous YOLO11n + 1D-TCN highway crash AI, capacitated CoERS TPL & e-RaktKosh survival routing, Odisha NH-16 sovereign DPI integration, and sub-5-minute PM-RAHAT cashless trauma care.",
};

export default function PlatformOverviewPage() {
  return <LandingView />;
}
