# The two NestJS APIs (admin-api, clinic-api), built from the repository root:
#   docker build -f deploy/docker/api.Dockerfile --build-arg APP=clinic-api --target run .
FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable && corepack prepare pnpm@9.14.4 --activate
WORKDIR /repo

FROM base AS build
ARG APP
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages packages
COPY apps/${APP} apps/${APP}
RUN pnpm install --frozen-lockfile --filter "${APP}..."
RUN pnpm --filter "${APP}" build

# admin-api only: applies pending catalog migrations, then exits
# (needs DATABASE_MIGRATION_URL, the owner role).
FROM build AS migrate
ARG APP
WORKDIR /repo/apps/${APP}
CMD ["pnpm", "exec", "drizzle-kit", "migrate"]

# Production dependencies in the workspace layout, not `pnpm deploy`: the
# @cabinova/medicines-db schema is a .ts file that Node only runs outside
# node_modules (type stripping), so packages/ stays a real folder.
FROM base AS run
ARG APP
ENV NODE_ENV=production
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages packages
COPY apps/${APP}/package.json apps/${APP}/
RUN pnpm install --frozen-lockfile --prod --filter "${APP}..." && rm -rf /pnpm/store
COPY --from=build /repo/apps/${APP}/dist apps/${APP}/dist
WORKDIR /repo/apps/${APP}
USER node
CMD ["node", "dist/main"]
