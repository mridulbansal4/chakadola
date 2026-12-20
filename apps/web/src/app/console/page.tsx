import type { Metadata } from "next";
import { MeshView } from "@/components/mesh/MeshView";

export const metadata: Metadata = {
  title: "NH-16 live command console",
  description:
    "Live NH-16 corridor command console: CoERS TPL + e-RaktKosh survival routing, 1.5 km Rakshak mobilization, 300m ATCS green wave, and <5-min PM-RAHAT pre-authorisation.",
};

export default function LiveConsolePage() {
  return <MeshView />;
}
