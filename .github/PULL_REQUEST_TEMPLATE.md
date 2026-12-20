## Summary

<!-- Briefly describe what changed and why. Reference the canonical ID (F-01..F-16, API-01..API-18, M-01..M-10, R-01..R-12) or issue number. -->

- **Canonical ID / Issue:**
- **Type:** `feat` | `fix` | `perf` | `sec` | `docs` | `chore` | `test` | `refactor` | `ci`

## Changes

-

## Verification

- [ ] `just rust` (`cargo fmt --check`, `clippy -D warnings`, `cargo test --workspace`) — if `crates/` or `hardware/` changed
- [ ] `just py` (`ruff check`, `pytest`) — if `services/` changed
- [ ] `just web` (`lint:design`, `typecheck`, `vitest`, `build`) — if `apps/` or `packages/` changed
- [ ] `just evals` (clinical zero-hallucination, statutory `S.O. 2489(E)`, PII red-team) — if prompts, catalog, or FSM logic changed
- [ ] `just contract` (`18/18` OpenAPI 3.1 endpoints) — if `api/openapi.yaml` or gateway handlers changed

## Safety, Privacy & Compliance Checklist

- [ ] **Clinical Lock (`R-01`):** No free-form LLM generation of outbound medical/first-aid instructions.
- [ ] **Zero-PII & DPDP (`R-06`, `Sec 134A`):** No bystander phone/name/address stored or sent to `eDAR`; uninvolved faces/plates redacted in RAM before persistence.
- [ ] **Honest Metrics (`CoERS Rule 02`):** No inflated accuracy claims; failure modes documented alongside any benchmark update.
- [ ] **Secrets & Attribution (`CoERS Rule 01`):** No credentials, tokens, or unattributed third-party assets (`NOTICE.md` updated if needed).
- [ ] **Design System (`DESIGN.md`):** No raw hex colors outside `packages/design-tokens/tokens.css`; Day Civic light-mode contrast verified.
