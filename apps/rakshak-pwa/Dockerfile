# CHAKADOLA Rakshak PWA - build context = repo root:
#   docker build -f apps/rakshak-pwa/Dockerfile -t chakadola/rakshak-pwa .
#   docker run -p 3001:3001 chakadola/rakshak-pwa
# Override the gateway at build time: --build-arg VITE_ORCHESTRATOR_API_URL=http://localhost:8080
FROM node:24-alpine AS build
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@11.9.0 --activate
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/design-tokens packages/design-tokens
COPY apps/rakshak-pwa/package.json apps/rakshak-pwa/package.json
RUN pnpm install --filter @chakadola/rakshak-pwa... --frozen-lockfile --config.strict-dep-builds=false
COPY apps/rakshak-pwa apps/rakshak-pwa
# Locked ATLS catalog + 64-clip 4-language WAV voice bank + 1D-TCN INT8 ONNX model (bundled by scripts/sync-assets.mjs)
COPY ai/prompts ai/prompts
COPY data/audio_bank data/audio_bank
COPY data/models/crash_imu_tcn.io.json data/models/crash_imu_tcn.onnx data/models/
ARG VITE_ORCHESTRATOR_API_URL=http://localhost:8080
ENV VITE_ORCHESTRATOR_API_URL=${VITE_ORCHESTRATOR_API_URL}
ARG VITE_CONSOLE_ORIGIN=http://localhost:3000
ENV VITE_CONSOLE_ORIGIN=${VITE_CONSOLE_ORIGIN}
RUN pnpm --filter @chakadola/rakshak-pwa build

FROM nginxinc/nginx-unprivileged:1.31-alpine
ARG VITE_CONSOLE_ORIGIN=http://localhost:3000
ENV CONSOLE_ORIGIN=${VITE_CONSOLE_ORIGIN} \
    NGINX_ENVSUBST_FILTER="^CONSOLE_ORIGIN$"
COPY --chown=101:101 apps/rakshak-pwa/nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build --chown=101:101 /repo/apps/rakshak-pwa/dist /usr/share/nginx/html
USER 101
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3001/ >/dev/null || exit 1
