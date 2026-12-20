import { Activity, Compass, Gauge, Hospital, ScanEye, ScrollText, ShieldCheck, Smartphone, Swords } from "lucide-react";

export const NAV_ITEMS = [
  { href: "/", label: "Platform overview", hint: "Antigravity landing & 3D architecture", icon: Compass },
  { href: "/console", label: "Live mesh", hint: "NH-16 trauma command canvas", icon: Activity },
  { href: "/vision", label: "Vision & ML lab", hint: "YOLO11n ONNX, IMU & survival lab", icon: ScanEye },
  { href: "/bystander", label: "Bystander mobile", hint: "Offline Rakshak field PWA", icon: Smartphone },
  { href: "/simulator", label: "Judge simulator", hint: "Euclidean vs Chakadola replay", icon: Swords },
  { href: "/er", label: "ER trauma desk", hint: "CMO bay lock & TPL heartbeat", icon: Hospital },
  { href: "/sho", label: "SHO eDAR desk", hint: "90s PM-RAHAT police sign-off", icon: ShieldCheck },
  { href: "/audit", label: "Audit explorer", hint: "RFC 6962 Merkle & Rah-Veer", icon: ScrollText },
  { href: "/benchmarks", label: "Honest benchmarks", hint: "CoERS Rule 02 failure matrix", icon: Gauge },
] as const;
