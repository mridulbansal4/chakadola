import type { Metadata } from "next";
import { Suspense } from "react";
import { ErView } from "@/components/er/ErView";
import { LoadingState } from "@/components/ui/States";

export const metadata: Metadata = {
  title: "ER trauma desk",
  description:
    "15-minute pre-arrival kinematic MOI, deterministic ATLS triage, 30-minute e-RaktKosh O-negative soft-locks, and 8-hour shift CoERS TPL heartbeat.",
};

export default function ErPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading ER trauma desk" />}>
      <ErView />
    </Suspense>
  );
}
