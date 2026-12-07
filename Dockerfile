# syntax=docker/dockerfile:1

# Pin to an exact patch (e.g. 24.x.y-slim) or a digest before production.
# slim (glibc) is deliberate: @tailwindcss/oxide and sharp ship native binaries.
ARG NODE_VERSION=24-slim

# ---- deps: reinstall only when the lockfile changes
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund

# ---- builder: cacheComponents prerenders here, so build-time data access runs in this stage
FROM node:${NODE_VERSION} AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Need a secret during prerender? Add a line per secret, never ARG/ENV:
#   --mount=type=secret,id=database_url,env=DATABASE_URL \
# and build with: docker build --secret id=database_url,env=DATABASE_URL .
RUN --mount=type=cache,target=/app/.next/cache \
    npm run build

# ---- runner: traced server + static assets only, non-root
FROM node:${NODE_VERSION} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
# standalone output excludes these; server.js expects them beside it
COPY --from=builder --chown=node:node /app/.next/static ./.next/static

USER node
EXPOSE 3000
CMD ["node", "server.js"]