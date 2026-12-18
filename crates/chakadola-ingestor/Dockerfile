# syntax=docker/dockerfile:1
# Build context: repository root
#   docker build -f crates/chakadola-ingestor/Dockerfile .
FROM rust:1-bookworm AS builder
WORKDIR /build
# Workspace manifests + all member crates (members must exist for the workspace to resolve).
COPY Cargo.toml Cargo.lock clippy.toml ./
COPY crates ./crates
RUN --mount=type=cache,target=/usr/local/cargo/registry,sharing=locked \
    --mount=type=cache,target=/build/target,sharing=locked \
    cargo build --release --locked -p chakadola-ingestor \
    && cp target/release/chakadola-ingestor /usr/local/bin/chakadola-ingestor

FROM debian:bookworm-slim AS runtime
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --no-create-home chakadola
WORKDIR /app
COPY --from=builder /usr/local/bin/chakadola-ingestor /usr/local/bin/chakadola-ingestor
ENV CHAKADOLA_INGESTOR_BIND=0.0.0.0:8081 \
    CHAKADOLA_INGESTOR_AIS140_TCP_PORT=9140
EXPOSE 8081 9140
ENV RUST_LOG=info
USER chakadola
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
    CMD curl -fsS http://127.0.0.1:8081/health || exit 1
ENTRYPOINT ["/usr/local/bin/chakadola-ingestor"]
