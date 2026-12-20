import type { Metadata } from "next";
import { Suspense } from "react";
import { AuditView } from "@/components/audit/AuditView";
import { LoadingState } from "@/components/ui/States";

export const metadata: Metadata = {
  title: "Audit explorer",
  description:
    "Forensic RFC 6962 SHA-256 Merkle chain, client-side Web Crypto Ed25519 signature verifier, statutory BSA 2023 Section 63(4)(c) certificate, and zero-PII Rah-Veer ₹25,000 proof inspector.",
};

export default function AuditPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading cryptographic audit explorer" />}>
      <AuditView />
    </Suspense>
  );
}
