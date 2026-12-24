# Production image (plan 8.2). One image for any domain: SITE_URL and secrets are runtime-only.
# Build:  docker build -t drhoda .
# Run:    docker run --env-file .env -p 3000:3000 drhoda

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# No database, no secrets and no SITE_URL at build time: pages that need them render at runtime.
RUN SITE_URL=http://build.invalid npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 --gid nodejs nextjs
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/public ./public
COPY --from=build --chown=nextjs:nodejs /app/docker ./docker
COPY --from=build --chown=nextjs:nodejs /app/scripts/migrate.mjs /app/scripts/check-migrations.mjs /app/scripts/owner.mjs /app/scripts/launch-check.mjs /app/scripts/warmup.mjs /app/scripts/load-content.mjs /app/scripts/content.sql ./scripts/
COPY --from=build --chown=nextjs:nodejs /app/scripts/cloudflare/purge.mjs ./scripts/cloudflare/
COPY --from=build --chown=nextjs:nodejs /app/drizzle ./drizzle
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=40s --retries=3 CMD ["node", "docker/healthcheck.mjs"]
ENTRYPOINT ["sh", "docker/entrypoint.sh"]
