# syntax=docker/dockerfile:1.7

FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
# Corepack trong Node 22 chưa chạy được pnpm 12. Giữ phiên bản khớp "packageManager" trong package.json.
RUN apk add --no-cache libc6-compat \
  && npm install --global pnpm@12.29.0
WORKDIR /app

FROM base AS dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY packages/domain/package.json packages/domain/package.json
COPY packages/validation/package.json packages/validation/package.json
RUN pnpm install --frozen-lockfile --filter @qlts/web...

FROM dependencies AS builder
COPY apps/web apps/web
COPY packages/domain packages/domain
COPY packages/validation packages/validation
RUN pnpm --filter @qlts/web build

FROM dependencies AS migrator
COPY apps/web apps/web
COPY packages/domain packages/domain
COPY packages/validation packages/validation
WORKDIR /app/apps/web
CMD ["pnpm", "db:migrate"]

FROM node:22-alpine AS runner
ENV NODE_ENV="production"
ENV HOSTNAME="0.0.0.0"
ENV PORT="3000"
RUN apk add --no-cache libc6-compat \
  && addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs
WORKDIR /app
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public
USER nextjs
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
