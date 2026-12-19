import type { Metadata } from "next";
import { Suspense } from "react";
import { BystanderView } from "@/components/bystander/BystanderView";
import { LoadingState } from "@/components/ui/States";

export const metadata: Metadata = { title: "Bystander mobile" };

export default function BystanderPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading bystander mobile" />}>
      <BystanderView />
    </Suspense>
  );
}
