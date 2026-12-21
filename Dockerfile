# Multi-stage optimized Dockerfile for ReelStory Next.js Monorepo
# Base image
FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@12.23.0 --activate

# Stage 1: Install dependencies
FROM base AS deps
WORKDIR /app

# Copy workspace and package files first for optimal layer caching
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json tsconfig.base.json ./
COPY apps/web/package.json ./apps/web/
COPY packages/api-client/package.json ./packages/api-client/
COPY packages/validation/package.json ./packages/validation/
COPY packages/ui-tokens/package.json ./packages/ui-tokens/
COPY packages/profile-import/package.json ./packages/profile-import/
COPY packages/movie-providers/package.json ./packages/movie-providers/
COPY packages/storage/package.json ./packages/storage/
COPY packages/templates/package.json ./packages/templates/
COPY packages/renderer/package.json ./packages/renderer/
COPY packages/export/package.json ./packages/export/

RUN pnpm install --frozen-lockfile

# Stage 2: Build the monorepo application
FROM base AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY --from=deps /app/packages/api-client/node_modules ./packages/api-client/node_modules
COPY --from=deps /app/packages/validation/node_modules ./packages/validation/node_modules
COPY --from=deps /app/packages/ui-tokens/node_modules ./packages/ui-tokens/node_modules
COPY --from=deps /app/packages/profile-import/node_modules ./packages/profile-import/node_modules
COPY --from=deps /app/packages/movie-providers/node_modules ./packages/movie-providers/node_modules
COPY --from=deps /app/packages/storage/node_modules ./packages/storage/node_modules
COPY --from=deps /app/packages/templates/node_modules ./packages/templates/node_modules
COPY --from=deps /app/packages/renderer/node_modules ./packages/renderer/node_modules
COPY --from=deps /app/packages/export/node_modules ./packages/export/node_modules

COPY . .

# Set production build environment
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

RUN --mount=type=secret,id=tmdb_token \
    TMDB_ACCESS_TOKEN="$(cat /run/secrets/tmdb_token 2>/dev/null || true)" pnpm run build

# Stage 3: Minimal Production Runner
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Create unprivileged system user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy built standalone server and static assets
COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static
RUN mkdir -p /app/apps/web/.next/cache/images && \
    chown -R nextjs:nodejs /app/apps/web/.next/cache

VOLUME ["/app/apps/web/.next/cache/images"]

USER nextjs

EXPOSE 3000

CMD ["node", "apps/web/server.js"]
