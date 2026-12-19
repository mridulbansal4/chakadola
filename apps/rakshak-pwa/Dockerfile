# CHAKADOLA Rakshak PWA — build context = repo root:
#   docker build -f apps/rakshak-pwa/Dockerfile -t chakadola/rakshak-pwa .
#   docker run -p 3001:3001 chakadola/rakshak-pwa
# Override the gateway at build time: --build-arg VITE_ORCHESTRATOR_API_URL=http://localhost:8080
FROM node:24-alpine AS build
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@11.9.0 --activate
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/design-tokens packages/design-tokens
COPY apps/rakshak-pwa/package.json apps/rakshak-pwa/package.json
RUN pnpm install --filter @chakadola/rakshak-pwa... --no-frozen-lockfile --config.strict-dep-builds=false
COPY apps/rakshak-pwa apps/rakshak-pwa
# locked ATLS catalog (validated + bundled by scripts/sync-assets.mjs in prebuild)
COPY ai/prompts ai/prompts
COPY data/audio_bank data/audio_bank
ARG VITE_ORCHESTRATOR_API_URL=http://localhost:8080
ENV VITE_ORCHESTRATOR_API_URL=${VITE_ORCHESTRATOR_API_URL}
RUN pnpm --filter @chakadola/rakshak-pwa build

FROM nginx:1.27-alpine
COPY apps/rakshak-pwa/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/rakshak-pwa/dist /usr/share/nginx/html
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3001/ >/dev/null || exit 1
