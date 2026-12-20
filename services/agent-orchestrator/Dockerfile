# CHAKADOLA agent-orchestrator (:8080). Build context = repo root:
#   docker build -f services/agent-orchestrator/Dockerfile -t chakadola-orchestrator .
FROM python:3.12-slim AS base
COPY --from=ghcr.io/astral-sh/uv:0.11 /uv /uvx /usr/local/bin/
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy \
    CHAKADOLA_REPO_ROOT=/app DPI_ADAPTER_MODE=sandbox_local
WORKDIR /app/services/agent-orchestrator

# Dependencies first (layer cache). Extras: db (psycopg) + live (google-genai/ADK; inert without keys).
ARG UV_EXTRAS="--extra db --extra live"
COPY services/agent-orchestrator/pyproject.toml services/agent-orchestrator/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project ${UV_EXTRAS}

COPY services/agent-orchestrator/src ./src
RUN uv sync --frozen --no-dev ${UV_EXTRAS}

# Locked clinical catalog, OpenAPI 3.1 contract, shared seed and Tier-1 audio bank.
COPY api /app/api
COPY ai/prompts /app/ai/prompts
COPY data/seed /app/data/seed
COPY data/audio_bank /app/data/audio_bank

# INGESTOR_URL / ROUTER_URL / VISION_URL / DATABASE_URL are injected by docker compose.
ENV SEED_PATH=/app/data/seed/odisha_nh16.json
EXPOSE 8080
RUN useradd --create-home --uid 10001 chakadola
USER chakadola
HEALTHCHECK --interval=15s --timeout=3s --retries=5 \
  CMD python -c "import urllib.request,sys;sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8080/health',timeout=2).status==200 else 1)"
CMD ["/app/services/agent-orchestrator/.venv/bin/uvicorn", "chakadola_orchestrator.app:create_app", "--factory", \
     "--host", "0.0.0.0", "--port", "8080"]
