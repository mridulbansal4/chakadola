# LOG

- 2026-12-19 (TASK-44): Fixed blank screen on `Report crash now` in `apps/rakshak-pwa`. Root cause: manual SOS sent `cancel_window_15s_elapsed: false`, so `chakadola-ingestor` returned `status: NOT_TRIGGERED_CANCEL_WINDOW_OPEN` with `incident_id: null`, which overwrote `incident.id` with `null` and crashed `incident.id.slice(0, 8)` in `App.tsx`. Fixed `buildMobileSosBody` (`cancel_window_15s_elapsed: c.cancelElapsed || c.manual`), typed `MobileSosResponse.incident_id: string | null`, guarded `useCrashFlow` / `App.tsx` / `CrashPanel.tsx` + poisoned `sessionStorage` recovery, added `cascade.test.ts` (57/57 vitest, build 4.74 MB precache), and verified live in Playwright (`.agent/screenshots/TASK-44-report-crash-now.png`).
- 2026-12-19 (TASK-43): Added Bystander Mobile phone-screen layout (`390x844` frame on `:3001` desktop + dedicated `/bystander` phone stage in `apps/web`), main-page `Bystander mobile` launcher button on Live mesh + left rail + omnibox, aligned button grids (`0.0 px` alignment variance across Crash SOS, Coach, Rah-Veer, LangBar, Tabs), contained `CountdownOverlay`, `postMessage` Day/Night sync, and Vite dev `/ort/*` static middleware. Verified via EGM Goldfish plan review, `lint-design`, `web` 18/18 vitest + Next build, `rakshak-pwa` 54/54 vitest + Vite build (`4.74 MB` precache), axe WCAG 2.2 AA (0 violations Day/Night), and Playwright clickthrough screenshots (`.agent/screenshots/TASK-43-1-main-page.png` .. `TASK-43-5-pwa-direct-phone.png`).
- 2026-12-19: repo unpacked, git init, seed generated (18 hospitals/30 rakshaks/12 ambulances/6 clips), migration extracted, design tokens + pnpm root written.
- PWA workstream done: 45 vitest + 1 offline Playwright pass; precache 0.78MB (ORT wasm 14MB runtime-cached, not precached).
- Web workstream done: typecheck, lint-design, vitest 13/13, next build 7 routes, docker build OK.
- Rust done: 64 tests, clippy -D warnings clean; solver mean 4us release; BSA PDF 114us. Fixed openapi example checksum *5A->*67.
- Orchestrator done (105 tests, red-team 175 cases). Vision done (32 tests, synthetic clips, Rule-02 strata).
- Live integration: contract suite 18/18 after fixing API-04 boolean button_override (openapi enum) and test digests.
- Fixed: replay fusion/ambulance/soft-lock leaks; clip B moved onto Tangi CHC approach (pit-stop now exercised); timeline semantics.
- Fixed: Windows ::1 localhost callbacks; double T0 leaf race (test reproduces); presumptive major-trauma routing; PDF title.
- Added: E-10/E-12/E-14 Postgres mirroring + restart rehydration; PM-RAHAT graph adopt() for rehydrated cases (was 500).
- Fixed: web benchmark strata aliases; live store seeded from incidents list; PWA real-ONNX preprocessing; PWA nginx .mjs MIME.
- Added: axe WCAG 2.2 AA suite (18/18 after night-mode state tokens + focusable scroll regions); promptfoo 7/7.
- CI workflows rewritten to real gates; GCP deploy manual + guarded; gitleaks clean; actionlint clean.
