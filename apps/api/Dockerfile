FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@latest --activate

# --- deps: install only api dependencies ---
FROM base AS deps
WORKDIR /workspace
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/package.json
# Stub other workspace packages so pnpm doesn't error
RUN mkdir -p apps/web apps/landing packages && \
    echo '{"name":"web","version":"0.0.0"}' > apps/web/package.json && \
    echo '{"name":"landing","version":"0.0.0"}' > apps/landing/package.json
RUN pnpm install --no-frozen-lockfile --filter=api

# --- builder: compile TypeScript ---
FROM base AS builder
WORKDIR /workspace
COPY --from=deps /workspace/node_modules ./node_modules
COPY --from=deps /workspace/apps/api/node_modules ./apps/api/node_modules
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api ./apps/api
WORKDIR /workspace/apps/api
RUN node --import=tsx ace.js build --ignore-ts-errors && \
    sed -i 's/\.ts"/\.js"/g' build/package.json

# --- geoip: the local files nodes are placed with (see scripts/fetch-geodata.sh) ---
# DB-IP is published monthly. GEOIP_MONTH (YYYY-MM, passed by deploy.sh and the CI)
# changes this layer once a month; without it the first files stay in the build
# cache. A failed download leaves a file out and the API runs without it.
FROM alpine:3.20 AS geoip
ARG GEOIP_MONTH
COPY apps/api/scripts/fetch-geodata.sh /fetch-geodata.sh
RUN sh /fetch-geodata.sh /geoip "$GEOIP_MONTH"

# --- runner: production image ---
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /workspace/apps/api/build .
COPY --from=builder /workspace/apps/api/resources ./resources
COPY --from=geoip /geoip ./resources/geoip
RUN npm install --omit=dev --ignore-scripts

EXPOSE 3333
CMD ["node", "bin/server.js"]
