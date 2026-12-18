# syntax=docker/dockerfile:1
# Build context: repository root
#   docker build -f crates/chakadola-router/Dockerfile .
FROM rust:1-bookworm AS builder
WORKDIR /build
# Workspace manifests + all member crates (members must exist for the workspace to resolve).
COPY Cargo.toml Cargo.lock clippy.toml ./
COPY crates ./crates
RUN --mount=type=cache,target=/usr/local/cargo/registry,sharing=locked \
    --mount=type=cache,target=/build/target,sharing=locked \
    cargo build --release --locked -p chakadola-router \
    && cp target/release/chakadola-router /usr/local/bin/chakadola-router

FROM debian:bookworm-slim AS runtime
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --no-create-home chakadola
WORKDIR /app
COPY --from=builder /usr/local/bin/chakadola-router /usr/local/bin/chakadola-router
COPY data/seed /app/data/seed
ENV SEED_PATH=/app/data/seed/odisha_nh16.json \
    CHAKADOLA_ROUTER_CRYPTO_BIND=0.0.0.0:8082
EXPOSE 8082
ENV RUST_LOG=info
USER chakadola
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
    CMD curl -fsS http://127.0.0.1:8082/health || exit 1
ENTRYPOINT ["/usr/local/bin/chakadola-router"]
