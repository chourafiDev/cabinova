# The three Next.js apps (admin-web, clinic-web, landing), built from the root:
#   docker build -f deploy/docker/web.Dockerfile --build-arg APP=clinic-web \
#     --build-arg API_URL=http://clinic-api:4100 .
FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@9.14.4 --activate
WORKDIR /repo

FROM base AS build
ARG APP
# The API as the container sees it, baked into the /api rewrite at build time
# (admin-web reads API_URL, clinic-web CLINIC_API_URL; landing has no API).
ARG API_URL=""
# landing only: where "Se connecter" sends a doctor (<subdomain>.<BASE_DOMAIN>),
# baked into the page. Empty means cabinova.ma.
ARG BASE_DOMAIN=""
ENV NEXT_OUTPUT=standalone API_URL=${API_URL} CLINIC_API_URL=${API_URL}
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages packages
COPY apps/${APP} apps/${APP}
# public/ is empty in git (so absent from a fresh checkout), but copied below.
RUN mkdir -p apps/${APP}/public
RUN pnpm install --frozen-lockfile --filter "${APP}..."
RUN NEXT_PUBLIC_TENANT_BASE_DOMAIN="${BASE_DOMAIN:-cabinova.ma}" pnpm --filter "${APP}" build

FROM node:22-bookworm-slim AS run
ARG APP
ARG API_URL=""
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 \
    APP=${APP} API_URL=${API_URL} CLINIC_API_URL=${API_URL}
WORKDIR /app
COPY --from=build --chown=node:node /repo/apps/${APP}/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/${APP}/.next/static ./apps/${APP}/.next/static
COPY --from=build --chown=node:node /repo/apps/${APP}/public ./apps/${APP}/public
USER node
EXPOSE 3000
CMD ["sh", "-c", "exec node apps/$APP/server.js"]
