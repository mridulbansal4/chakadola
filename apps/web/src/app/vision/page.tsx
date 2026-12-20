import type { Metadata } from "next";
import { VisionLabView } from "@/components/vision/VisionLabView";

export const metadata: Metadata = {
  title: "Vision & ML lab",
  description:
    "Live YOLO11n ONNX dashcam kinematics, 22.6 KB 1D-TCN 50 Hz IMU oscilloscope, and Golden-Hour competing-risks survival & NH-16 staging models",
};

export default function VisionPage() {
  return <VisionLabView />;
}
