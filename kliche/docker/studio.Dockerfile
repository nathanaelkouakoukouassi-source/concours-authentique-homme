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
ENV NEXT_TELEMETRY_DISABLED=1
RUN --mount=type=secret,id=ca,required=false \
    if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
    pnpm install --frozen-lockfile --filter "@kliche/studio..." \
 && pnpm --filter @kliche/studio build

# Image finale : serveur Next.js autonome (output: standalone).
FROM node:22-alpine
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build /app/apps/studio/.next/standalone ./
COPY --from=build /app/apps/studio/.next/static ./apps/studio/.next/static
COPY --from=build /app/apps/studio/public ./apps/studio/public
USER node
EXPOSE 3000
# Adresse de l'API lue au démarrage : API_INTERNAL_URL (ou API_INTERNAL_HOSTPORT).
CMD ["node", "apps/studio/server.js"]
