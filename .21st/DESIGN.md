# `.21st/DESIGN.md` — CHAKADOLA (`ଚକାଡୋଳା`) Project Design Context

Read this file alongside root [`DESIGN.md`](../DESIGN.md) before building or reviewing any UI in `apps/web` or `apps/rakshak-pwa`.

## Identity & Material World
- **Product:** Autonomous Golden-Hour highway crash vision, capacitated `CoERS TPL` + `e-RaktKosh` trauma routing, `<5-min` `PM-RAHAT` (`S.O. 2489(E)`) cashless pre-authorization, and Zero-PII `Ed25519` `Rah-Veer` OS for Odisha NH-16.
- **Character:** Calm, exact, life-critical, sovereign Indic.
- **Modes:** `day-civic` (`#FAF9F9` warm daylight canvas, `#FFFFFF` cards/rail, `rgba(31,31,31,0.07)` whisper hairline) and `night-command` (`#090B10` 2:00 AM low-glare obsidian canvas, `#111621` elevated surface, `#232C40` hairline).

## Reusable Project Primitives (`apps/web/src/components/ui`)
- `Card` (`Card.Header`, `Card.Title`, `Card.Description`, `Card.Content`, `Card.Footer`, `CardTitle`, `PageHeading`, `Divider`) — `24px` tonal surface (`p-6`). Never nest a `Card` or bordered sub-box inside a `Card`; use `divide-y` / `divide-x divide-border-subtle`.
- `Pill` / `PillLink` (`Pill.tsx` / `PillButton.tsx`) — `9999px` full-pill controls (`sky` `#9DD2FF` + `#000000` ink, `primary`, `chip`, `ghost`, `critical`, `link`) with `inline-grid` width-locked `busy` states.
- `Badge` (`Badge.tsx` / `StatusPill.tsx`) — Quiet dot + muted text for `neutral`/`info`/`sky` metadata; high-contrast semantic tint pills reserved strictly for `critical` (`p1`), `urgent` (`p2`), `ready` (`p3`), and `sealed`.

## Hard Lint & Motion Rules (`apps/web/scripts/lint-design.mjs`)
1. Zero raw `#hex` outside `packages/design-tokens/*.css`.
2. Zero `transition: all` / `transition-all`.
3. Zero hover movement (`hover:-translate-*`, `hover:scale-*` fail CI); `:active` uses `scale(0.98)` (`100ms ease-out`).
4. Zero emojis as icons (`lucide-react` `16px`/`18px` `strokeWidth={1.5}` only) and zero `uppercase` classes (sentence case only).
5. Disclosures use `.disclosure-collapse` (`grid-template-rows: 0fr <-> 1fr` + `opacity`); springs are critically damped (`bounce: 0`).
