import type { Metadata } from "next";
import { Suspense } from "react";
import { ErView } from "@/components/er/ErView";
import { LoadingState } from "@/components/ui/States";

export const metadata: Metadata = { title: "ER trauma desk" };

export default function ErPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading ER desk" />}>
      <ErView />
    </Suspense>
  );
}
