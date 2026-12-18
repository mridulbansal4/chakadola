# .agent/STATE.md — CHAKADOLA build state (read FIRST on resume)

## Repo
- Root: C:\Projects2\chakadola\chakadola (git, branch main) · remote: https://github.com/mridulbansal4/chakadola
- Contracts: .agent/CONTRACTS.md (ports, internal endpoints, event bus)
- Tasks: .agent/tasks.json + .agent/tasks/TASK-XX.json (regenerate: `python scripts/sync_backlog_to_ralph.py`)
- Status: **37 done · 3 partial (TASK-19 live Gemini untested, TASK-21 audio only English, TASK-42 upload manual) · 2 not done (TASK-40 GCP deploy, TASK-41 video)**

## How to run
- `docker compose up --build` (+ `POSTGIS_HOST_PORT=55432` on this machine: a native Windows PostgreSQL owns 5432)
- `python scripts/wait_for_stack.py` → web :3000, PWA :3001, gateway :8080, ingestor :8081 (+TCP 9140), router :8082, vision :8083

## Final verification (2026-12-19)
| Gate | Result |
|---|---|
| Rust fmt + clippy -D warnings + tests | 66 pass |
| Orchestrator ruff + pytest | 110 pass (175-case red-team: 0 clinical drift, 0 PII leak, 100% S.O. 2489(E) clauses) |
| Vision ruff + pytest | 32 pass |
| Web typecheck + design lint + vitest + build | 17 pass |
| PWA typecheck + vitest + build + Playwright offline | 48 + 1 pass, precache 4.7 MB |
| Contract suite vs docker compose stack | 18/18 schema-validated |
| axe WCAG 2.2 AA (console 6 routes x 2 themes, PWA 4 langs + night) | 18/18 |
| promptfoo | 7/7 |
| oha AIS-140 ingest | 117,848 req/s, p99 1.89 ms |
| gitleaks full history | no leaks (narrow allowlist for reviewed false positives) |
| terraform validate (infra/terraform-gcp) | valid (not applied) |

## Phase 00 decisions (toolchain)
- Installed: just, oha (cargo). Not installed: rustyard, hurl, typst (fallbacks: pytest contract runner, native Rust PDF).
- Third-party agent-skill installers (ralph-loop, hallmark, briefatto, 21st CLI, gstack clone, agent-reach) were NOT run:
  they modify agent config from unvetted sources. The prompt's inline fallback laws were applied instead.

## Integration bugs found & fixed after the parallel workstreams (see LOG.md)
- Replays fused into stale incidents and leaked ambulances/soft-locks → force_new fusion + release on completion.
- Windows `localhost` → ::1 broke Rust→gateway callbacks → 127.0.0.1 defaults; gateway also records AIS-140 itself.
- Double T0 Merkle leaf under concurrent upserts; FK ordering; router-owned E-10/E-12/E-14 never persisted → mirrored.
- Untriaged high-energy crashes routed to CT-less DHH → presumptive major-trauma rule.
- PWA fed zeros to the real ONNX model (channel names/units/rate/window/labels) → fixed per io spec.
- PWA Docker served .mjs as octet-stream (ORT never loaded); PM-RAHAT 500 after restart; WCAG contrast in night mode.

## Next (human)
- Record the 2-min demo video (TASK-41); GCP deploy with team credentials (TASK-40); Drive upload + incognito check (TASK-42).
- Clinician + native-speaker review of ai/prompts/atls_protocol.json; real CADP/CCD evaluation.
