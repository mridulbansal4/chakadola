/**
 * Chakadola Unblinking Concentric Eye: black iris ring, warm white sclera, and a vermilion outer
 * pulse ring only while an active incident exists (pulse disabled under prefers-reduced-motion).
 */
export function EyeEmblem({ active, size = 36 }: { active: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label={active ? "Chakadola eye: active incident live" : "Chakadola eye: watching, no active incident"}
      className="shrink-0 overflow-visible"
    >
      {active ? (
        <circle cx="24" cy="24" r="22" className="eye-pulse" style={{ fill: "none", stroke: "var(--brand-vermilion)", strokeWidth: 2.5 }} />
      ) : (
        <circle cx="24" cy="24" r="22" style={{ fill: "none", stroke: "var(--border-hairline)", strokeWidth: 1.5 }} />
      )}
      <circle cx="24" cy="24" r="17" style={{ fill: "var(--bg-surface)", stroke: "var(--ink-primary)", strokeWidth: 1.5 }} />
      <circle cx="24" cy="24" r="10.5" style={{ fill: "none", stroke: "var(--ink-primary)", strokeWidth: 4 }} />
      <circle cx="24" cy="24" r="4.5" style={{ fill: "var(--ink-primary)" }} />
    </svg>
  );
}
