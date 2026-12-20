# CHAKADOLA task runner (https://github.com/casey/just)
set windows-shell := ["powershell.exe", "-NoLogo", "-NoProfile", "-Command"]

default:
    @just --list

# Install all toolchain deps (Rust, Python, Node)
setup:
    cargo fetch
    uv sync --directory services/agent-orchestrator
    uv sync --directory services/vision-moi
    pnpm install
    uv run --no-project python scripts/seed_odisha_nh16.py

# Regenerate deterministic NH-16 seed (JSON + SQL)
seed:
    uv run --no-project python scripts/seed_odisha_nh16.py

# Full local stack, zero API keys (CoERS Rule 03)
demo:
    docker compose up --build -d
    uv run --no-project python scripts/wait_for_stack.py

down:
    docker compose down

# Rust gate (auto-selects GNU toolchain on Windows when MSVC cl.exe is absent)
[unix]
rust:
    cargo fmt --all -- --check
    cargo clippy --workspace --all-targets -- -D warnings
    cargo test --workspace

[windows]
rust:
    if (Test-Path 'C:\msys64\ucrt64\bin') { $env:PATH = "C:\msys64\ucrt64\bin;$env:PATH" }; $tc = @(); where.exe cl.exe *> $null; if ($LASTEXITCODE -ne 0) { $gnu = rustup toolchain list 2>$null | Select-String 'stable-x86_64-pc-windows-gnu'; if ($gnu) { $tc = @('+stable-x86_64-pc-windows-gnu') } }; cargo @tc fmt --all -- --check; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; cargo @tc clippy --workspace --all-targets -- -D warnings; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; cargo @tc test --workspace

# Python gates (separate recipe lines ensure non-zero ruff exit codes are never masked in PowerShell)
py:
    uv run --directory services/agent-orchestrator ruff check .
    uv run --directory services/agent-orchestrator pytest -q
    uv run --directory services/vision-moi ruff check .
    uv run --directory services/vision-moi pytest -q

# Web + PWA gates
web:
    pnpm --filter @chakadola/web lint:design
    pnpm --filter @chakadola/web typecheck
    pnpm --filter @chakadola/web test
    pnpm --filter @chakadola/web build
    pnpm --filter @chakadola/rakshak-pwa typecheck
    pnpm --filter @chakadola/rakshak-pwa test
    pnpm --filter @chakadola/rakshak-pwa build

# Live contract suite against a running stack (API-01..API-18)
contract:
    uv run --no-project --with pytest --with httpx --with pyyaml --with jsonschema --with pynacl pytest -q -s tests/contract

test-contract: contract

# Clinical + statutory + PII + fuzz red-team gate
evals:
    uv run --directory services/agent-orchestrator pytest -q tests/test_redteam.py tests/test_fuzz_guard.py

# Ingest latency benchmark (requires oha; :8081 is bound to 127.0.0.1)
bench:
    oha -z 15s -c 100 --no-tui http://127.0.0.1:8081/health

# Build Unstop #1849206 submission bundle in dist-submission/
package-submission *FLAGS:
    uv run --no-project python scripts/package_unstop_submission.py {{FLAGS}}

# Verify Unstop #1849206 submission bundle integrity & SHA-256 manifest
verify-submission:
    uv run --no-project python scripts/package_unstop_submission.py --verify-only

# Everything
verify: rust py web

# Canonical aliases referenced across docs
test: verify

check: verify

eval: evals
