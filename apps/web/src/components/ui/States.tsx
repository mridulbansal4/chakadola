import { CloudOff, Loader2, Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { API_BASE } from "@/lib/config";

const ICON = { strokeWidth: 1.75, size: 18, "aria-hidden": true } as const;

export function OfflineState({
  what,
  detail,
  expectedAt,
}: {
  what: string;
  detail?: string;
  expectedAt?: string;
}) {
  return (
    <div role="status" className="flex items-start gap-3 rounded-card border border-dashed border-hairline p-4 text-sm text-ink-2">
      <CloudOff {...ICON} className="mt-0.5 shrink-0 text-p2" />
      <div>
        <p className="font-medium text-ink">{what} unavailable</p>
        <p className="mt-1">
          {(detail ?? "The orchestrator gateway did not answer").replace(/\.$/, "")}. Expected at{" "}
          <code className="font-mono tabular text-xs">{expectedAt ?? API_BASE}</code>. Nothing is shown in its place — no
          fabricated data.
        </p>
      </div>
    </div>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-2 p-4 text-sm text-ink-muted">
      <Loader2 {...ICON} className="spin" />
      {label}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2 text-sm text-ink-2">
      <Inbox {...ICON} className="mt-0.5 shrink-0 text-ink-muted" />
      <div>
        <p className="font-medium text-ink">{title}</p>
        {children ? <div className="mt-1">{children}</div> : null}
      </div>
    </div>
  );
}

export const iconProps = ICON;
