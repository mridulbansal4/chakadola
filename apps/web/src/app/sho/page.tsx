import type { Metadata } from "next";
import { Suspense } from "react";
import { ShoView } from "@/components/sho/ShoView";
import { LoadingState } from "@/components/ui/States";

export const metadata: Metadata = { title: "SHO eDAR desk" };

export default function ShoPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading SHO desk" />}>
      <ShoView />
    </Suspense>
  );
}
