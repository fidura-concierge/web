# syntax=docker/dockerfile:1

ARG BUN_VERSION=1.4.5
ARG CADDY_VERSION=2.11.9

FROM oven/bun:${BUN_VERSION} AS base
WORKDIR /app

# ---- dev: Vite dev server with HMR; source is bind-mounted from the host -----
# node_modules lives in the bind mount too, so your editor sees the same types.
# The image is Debian (glibc) like the host, so native binaries work on both.
FROM base AS dev
ENV BUN_INSTALL_CACHE_DIR=/tmp/bun-cache
EXPOSE 5173
CMD ["sh", "-c", "bun install --frozen-lockfile && bun --bun run dev"]

# ---- build: static SPA assets ------------------------------------------------
FROM base AS build
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile
COPY . .
RUN bun --bun run build

# ---- prod: Caddy serves the SPA and proxies /api to the backend --------------
FROM caddy:${CADDY_VERSION}-alpine AS prod
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/build/client /srv
EXPOSE 80
