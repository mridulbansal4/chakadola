import type { Metadata } from "next";
import { Suspense } from "react";
import { SimulatorView } from "@/components/simulator/SimulatorView";
import { LoadingState } from "@/components/ui/States";

export const metadata: Metadata = { title: "Judge replay & chaos simulator" };

export default function SimulatorPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading simulator" />}>
      <SimulatorView />
    </Suspense>
  );
}
