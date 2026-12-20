import type { Metadata } from "next";
import { Suspense } from "react";
import { ShoView } from "@/components/sho/ShoView";
import { LoadingState } from "@/components/ui/States";

export const metadata: Metadata = {
  title: "SHO eDAR desk",
  description:
    "Gazette S.O. 2489(E) Clauses 6.3, 6.8, and 7.9 compliance cockpit: 90-second 1-tap police eDAR victim ID approval unlocking ₹1,50,000 NHA TMS 2.0 cashless trauma cover.",
};

export default function ShoPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading SHO eDAR desk" />}>
      <ShoView />
    </Suspense>
  );
}
