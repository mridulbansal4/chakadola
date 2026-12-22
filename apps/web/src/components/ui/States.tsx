import { CloudOff, Inbox, Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { API_BASE } from "@/lib/config";

const ICON = { strokeWidth: 1.5, size: 18, "aria-hidden": true } as const;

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
    <div role="status" className="flex items-start gap-3 border-t border-border-subtle py-4 text-sm text-ink-2">
      <CloudOff {...ICON} className="mt-0.5 shrink-0 text-p2" />
      <div className="min-w-0">
        <p className="font-[540] text-ink">{what} unavailable</p>
        <p className="mt-1 leading-relaxed">
          {(detail ?? "The orchestrator gateway did not answer").replace(/\.$/, "")}. Expected at{" "}
          <code className="font-mono tabular text-xs text-ink">{expectedAt ?? (API_BASE || "same-origin /api/v1")}</code>. Nothing is shown in its
          place - no fabricated data.
        </p>
      </div>
    </div>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="inline-flex items-center gap-2 py-2 text-sm text-ink-muted">
      <Loader2 {...ICON} className="spin shrink-0 text-ink-icon" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-3 text-sm text-ink-2">
      <Inbox {...ICON} className="mt-0.5 shrink-0 text-ink-icon" />
      <div className="min-w-0">
        <p className="font-[540] text-ink">{title}</p>
        {children ? <div className="mt-1 leading-relaxed">{children}</div> : null}
      </div>
    </div>
  );
}

export const iconProps = ICON;
