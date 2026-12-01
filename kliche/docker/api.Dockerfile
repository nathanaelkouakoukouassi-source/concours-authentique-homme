# syntax=docker/dockerfile:1.7
# Étape commune : Node 22 + pnpm. Le secret « ca » (facultatif) permet de
# construire derrière un proxy d'entreprise : --secret id=ca,src=ca.crt
FROM node:22-alpine AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN --mount=type=secret,id=ca,required=false \
    if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
    npm install -g pnpm@10.33.0 --no-fund --no-audit --loglevel=error
WORKDIR /app

FROM base AS build
COPY . .
RUN --mount=type=secret,id=ca,required=false \
    if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
    pnpm install --frozen-lockfile --filter "@kliche/api..." \
 && pnpm --filter @kliche/api build \
 && pnpm --filter @kliche/api deploy --prod --legacy /out

# Image finale : code compilé, dépendances de production, migrations SQL.
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out ./
COPY packages/database/migrations ./migrations
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- "http://127.0.0.1:${API_PORT:-4000}/ready" || exit 1
# Migrations : « node dist/migrate.js » (à lancer avant chaque nouvelle version).
CMD ["node", "dist/server.js"]
