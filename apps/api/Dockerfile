# Build from the repo root: docker build -f apps/api/Dockerfile .
FROM node:24-slim AS build
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile \
 && pnpm --filter @twinder/shared build \
 && pnpm --filter api build \
 && pnpm --filter api deploy --prod --legacy /out \
 && cp -r apps/api/dist apps/api/drizzle apps/api/assets /out/

FROM node:24-slim
# Fonts for the Open Graph images (SVG text rendered by sharp).
RUN apt-get update \
 && apt-get install -y --no-install-recommends fonts-dejavu-core \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=node:node /out .
USER node
EXPOSE 3000
# Migrations run on every boot, before the API listens.
CMD ["sh", "-c", "node dist/migrate.js && node dist/main.js"]
