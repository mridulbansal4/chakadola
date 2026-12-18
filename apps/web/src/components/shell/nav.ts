import { Activity, Gauge, Hospital, ScrollText, ShieldCheck, Swords } from "lucide-react";

export const NAV_ITEMS = [
  { href: "/", label: "Live mesh", icon: Activity },
  { href: "/simulator", label: "Judge simulator", icon: Swords },
  { href: "/er", label: "ER trauma desk", icon: Hospital },
  { href: "/sho", label: "SHO eDAR desk", icon: ShieldCheck },
  { href: "/audit", label: "Audit explorer", icon: ScrollText },
  { href: "/benchmarks", label: "Honest benchmarks", icon: Gauge },
] as const;
