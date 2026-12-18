# CHAKADOLA task runner (https://github.com/casey/just)
set windows-shell := ["powershell.exe", "-NoLogo", "-NoProfile", "-Command"]

default:
    @just --list

# Install all toolchain deps (Rust, Python, Node)
setup:
    cargo fetch
    cd services/agent-orchestrator; uv sync
    cd services/vision-moi; uv sync
    pnpm install
    python scripts/seed_odisha_nh16.py

# Regenerate deterministic NH-16 seed (JSON + SQL)
seed:
    python scripts/seed_odisha_nh16.py

# Full local stack, zero API keys (CoERS Rule 03)
demo:
    docker compose up --build -d
    python scripts/wait_for_stack.py

down:
    docker compose down

# Rust gate
rust:
    cargo fmt --all -- --check
    cargo clippy --workspace --all-targets -- -D warnings
    cargo test --workspace

# Python gates
py:
    cd services/agent-orchestrator; uv run ruff check .; uv run pytest -q
    cd services/vision-moi; uv run ruff check .; uv run pytest -q

# Web + PWA gates
web:
    pnpm --filter @chakadola/web typecheck
    pnpm --filter @chakadola/web test
    pnpm --filter @chakadola/web build
    pnpm --filter @chakadola/rakshak-pwa typecheck
    pnpm --filter @chakadola/rakshak-pwa test
    pnpm --filter @chakadola/rakshak-pwa build

# Live contract suite against a running stack (API-01..API-18)
contract:
    uv run --no-project --with pytest --with httpx --with pyyaml --with jsonschema --with pynacl pytest -q -s tests/contract

# Clinical + statutory + PII red-team gate
evals:
    cd services/agent-orchestrator; uv run pytest -q tests/test_redteam.py

# Ingest latency benchmark (requires oha)
bench:
    oha -z 15s -c 100 --no-tui http://localhost:8081/health

# Everything
verify: rust py web
