import type { Metadata } from "next";
import { BenchmarksView } from "@/components/benchmarks/BenchmarksView";

export const metadata: Metadata = { title: "Rule 02 failure-honesty & SLA benchmarks" };

export default function BenchmarksPage() {
  return <BenchmarksView />;
}
