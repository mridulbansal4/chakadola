import { Activity, Compass, Play } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { PillLink } from "@/components/ui/Pill";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl py-12">
      <Card className="p-8">
        <p className="font-mono tabular text-xs text-ink-muted">HTTP 404 · NH-16 corridor router</p>
        <h1 className="heading-gemini mt-2 text-[32px] leading-[40px] text-ink">
          Operational route not found
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
          The requested workstation path does not exist on this Chakadola command node. Return to the live
          NH-16 trauma mesh, platform overview, or launch a deterministic replay.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <PillLink
            href="/console"
            tone="sky"
            className="min-h-[44px] sm:min-h-[40px]"
            icon={<Activity size={16} strokeWidth={1.5} aria-hidden="true" />}
          >
            Back to live mesh
          </PillLink>
          <PillLink
            href="/"
            tone="chip"
            className="min-h-[44px] sm:min-h-[40px]"
            icon={<Compass size={16} strokeWidth={1.5} aria-hidden="true" />}
          >
            Platform overview
          </PillLink>
          <PillLink
            href="/simulator"
            tone="chip"
            className="min-h-[44px] sm:min-h-[40px]"
            icon={<Play size={16} strokeWidth={1.5} aria-hidden="true" />}
          >
            Open judge simulator
          </PillLink>
        </div>
      </Card>
    </div>
  );
}
