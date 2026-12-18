"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLive } from "@/components/live/LiveProvider";
import { EyeEmblem } from "./EyeEmblem";
import { NAV_ITEMS } from "./nav";

export function Rail() {
  const pathname = usePathname();
  const { active, hospitals, hospitalsSource } = useLive();
  return (
    <nav
      aria-label="Primary"
      className="hidden h-dvh w-[var(--rail-width)] shrink-0 flex-col justify-between border-r border-hairline bg-canvas-warm px-4 py-5 lg:flex"
    >
      <div>
        <Link href="/" className="flex items-center gap-3 rounded-pill px-2 py-1">
          <EyeEmblem active={active.length > 0} size={40} />
          <span>
            <span className="block font-display text-[26px] leading-none tracking-[-0.025em] text-ink">Chakadola</span>
            <span lang="or" className="font-odia block text-sm leading-[1.7] text-ink-muted">
              ଚକାଡୋଳା · Golden-hour trauma OS
            </span>
          </span>
        </Link>
        <ul className="mt-8 flex flex-col gap-1.5">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const current = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={current ? "page" : undefined}
                  className={`press flex h-11 items-center gap-3 rounded-pill border px-4 text-sm font-medium ${
                    current ? "border-hairline bg-surface text-indigo" : "border-transparent text-ink-2 hover:bg-surface-subtle"
                  }`}
                >
                  <Icon size={18} strokeWidth={1.75} aria-hidden />
                  {label}
                  {href === "/" && active.length > 0 ? (
                    <span className="ml-auto font-mono tabular text-xs text-p1" aria-label={`${active.length} active incidents`}>
                      {active.length}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="space-y-1 px-2 text-xs leading-relaxed text-ink-muted">
        <p>
          <span className="font-mono tabular">{hospitals.length}</span> CoERS TPL hospitals ·{" "}
          {hospitalsSource === "live" ? "live from gateway" : "seed bootstrap (synthetic capability)"}
        </p>
        <p>DPDP Sec 7(f) guard: zero-PII console</p>
      </div>
    </nav>
  );
}
