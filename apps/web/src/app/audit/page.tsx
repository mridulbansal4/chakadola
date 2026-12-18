import type { Metadata } from "next";
import { Suspense } from "react";
import { AuditView } from "@/components/audit/AuditView";
import { LoadingState } from "@/components/ui/States";

export const metadata: Metadata = { title: "Audit explorer" };

export default function AuditPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading audit explorer" />}>
      <AuditView />
    </Suspense>
  );
}
