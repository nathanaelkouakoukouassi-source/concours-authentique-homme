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
    pnpm install --frozen-lockfile --filter "@kliche/worker..." \
 && pnpm --filter @kliche/worker build \
 && pnpm --filter @kliche/worker deploy --prod --legacy /out

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out ./
USER node
CMD ["node", "dist/main.js"]
