# CHAKADOLA vision-moi (:8083) — YOLO11n + M-02b DashcamCrashNet ONNX + M-03 1D-TCN + DPDP Sec 7(f) RAM redaction.
# Build from the REPO ROOT:
#   docker build -f services/vision-moi/Dockerfile -t chakadola/vision-moi .
# Runtime image has NO torch (training lives in the optional `train` group, never installed here).
FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:0.11 /uv /uvx /bin/
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never PYTHONUNBUFFERED=1 \
    CHAKADOLA_REPO_ROOT=/app VISION_MOI_BIND=0.0.0.0:8083 VISION_RUNTIME_DIR=/tmp/vision-runtime

RUN apt-get update && apt-get install -y --no-install-recommends libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/* && useradd --create-home --uid 10001 vision

WORKDIR /app/services/vision-moi
COPY services/vision-moi/pyproject.toml services/vision-moi/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY services/vision-moi/src ./src
RUN uv sync --frozen --no-dev

# Bundled real CC BY-NC 4.0 demo clips + YOLO11n / M-02b / M-03 ONNX models + seed metadata (read-only at runtime)
COPY data/demo_clips /app/data/demo_clips
COPY data/models /app/data/models
COPY data/seed /app/data/seed

USER vision
EXPOSE 8083
HEALTHCHECK --interval=15s --timeout=3s --retries=5 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8083/health', timeout=2).status==200 else 1)"
CMD ["/app/services/vision-moi/.venv/bin/python", "-m", "vision_moi"]
