# syntax=docker/dockerfile:1.7
# CHAKADOLA web console. Build context = repo root:
#   docker build -f apps/web/Dockerfile -t chakadola-web --build-arg NEXT_PUBLIC_ORCHESTRATOR_API_URL=http://localhost:8080 .
ARG NODE_IMAGE=node:24-slim

FROM ${NODE_IMAGE} AS deps
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/design-tokens/package.json packages/design-tokens/
COPY packages/shared-schemas/package.json packages/shared-schemas/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter "@chakadola/web..."

FROM deps AS build
ARG NEXT_PUBLIC_ORCHESTRATOR_API_URL=http://localhost:8080
ARG NEXT_PUBLIC_RAKSHAK_PWA_URL=http://localhost:3001
ENV NEXT_PUBLIC_ORCHESTRATOR_API_URL=${NEXT_PUBLIC_ORCHESTRATOR_API_URL} \
    NEXT_PUBLIC_RAKSHAK_PWA_URL=${NEXT_PUBLIC_RAKSHAK_PWA_URL} \
    NEXT_TELEMETRY_DISABLED=1 \
    NEXT_STANDALONE=1
COPY packages/design-tokens packages/design-tokens
COPY packages/shared-schemas packages/shared-schemas
COPY data/seed/odisha_nh16.json data/seed/odisha_nh16.json
COPY api/openapi.yaml api/openapi.yaml
COPY apps/web apps/web
RUN pnpm --filter @chakadola/web build

FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
RUN groupadd --system --gid 1001 web && useradd --system --uid 1001 --gid web web
COPY --from=build --chown=web:web /repo/apps/web/.next/standalone ./
COPY --from=build --chown=web:web /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=web:web /repo/apps/web/public ./apps/web/public
USER web
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "apps/web/server.js"]
