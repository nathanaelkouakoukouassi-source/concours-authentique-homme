# 06 — Configuration et déploiement

## Développement local

Prérequis : Node.js ≥ 22.12, pnpm 10, PostgreSQL 16.

```bash
cd kliche
pnpm install
cp .env.example .env          # puis générer SECRET_KEY : openssl rand -base64 48
```

Créer les bases (une fois) :

```bash
psql -U postgres -c "CREATE ROLE kliche LOGIN PASSWORD 'kliche' CREATEDB" -c "CREATE DATABASE kliche OWNER kliche" -c "CREATE DATABASE kliche_test OWNER kliche"
```

```bash
pnpm db:migrate               # applique les migrations
pnpm dev                      # API :4000, worker, Studio :3001
```

- Studio : http://localhost:3001 — API : http://localhost:4000 — documentation de l’API : http://localhost:4000/docs
- Sans SMTP, les emails sont écrits dans `kliche/var/mail/` (fichiers `.html` et `.json`) : ouvrez le lien de confirmation
  depuis ces fichiers.

## Variables d’environnement

Toutes sont décrites dans `.env.example` et validées au démarrage (`packages/config`).

| Variable | Service | Rôle |
|---|---|---|
| `DATABASE_URL` | API, worker | PostgreSQL (données + file de tâches dans le schéma `pgboss`) |
| `SECRET_KEY` | API, worker | ≥ 32 caractères ; pseudonymisation des IP |
| `APP_STUDIO_URL`, `APP_CLIENT_URL`, `APP_ADMIN_URL` | API, worker | Liens des emails, origines autorisées |
| `TRUSTED_ORIGINS` | API | Optionnel : remplace la liste des origines autorisées |
| `TRUST_PROXY` | API | Voir 05-securite |
| `SESSION_COOKIE_SECURE` | API | Forcé à `true` en production |
| `SESSION_TTL_DAYS` | API | Durée glissante des sessions (30 par défaut) |
| `EMAIL_TRANSPORT`, `SMTP_URL`, `EMAIL_FROM` | worker | `smtp` obligatoire en production |
| `API_INTERNAL_URL` | Studio | Adresse de l’API vue par le serveur Next.js — **à définir aussi au moment du build** (le relais `/api` est figé au build) |

## Production — topologie recommandée

| Composant | Hébergement suggéré | Notes |
|---|---|---|
| PostgreSQL 16 | Service managé (Neon, Supabase, RDS, Scaleway…) | Sauvegardes quotidiennes + point-in-time recovery |
| API | Conteneur Node.js (Fly.io, Render, Railway, Scaleway Containers, ECS…) | `pnpm --filter @kliche/api build` puis `node dist/server.js` ; healthcheck `/ready` ; non exposée directement (réseau privé ou derrière le proxy) |
| Worker | Même image, processus distinct | `node dist/main.js` ; au moins une instance en permanence |
| Studio | Vercel ou conteneur Next.js | Répertoire racine `kliche/apps/studio` ; `API_INTERNAL_URL` = adresse privée de l’API |
| Emails | Fournisseur transactionnel SMTP (Brevo, Postmark, SES, Mailgun) | Domaine d’envoi authentifié (SPF, DKIM, DMARC) |
| Stockage (Phase 2) | S3-compatible (R2, S3, Scaleway, Wasabi) | Buckets privés, URL présignées |

Ordre de mise en production : migrations (`pnpm db:migrate` avec `DATABASE_URL` de production) → API → worker → Studio.

L’API et le worker ne sont pas des fonctions serverless : la file de tâches et les connexions PostgreSQL demandent des processus
permanents.

## Cohabitation avec le concours

Le déploiement Vercel existant (racine du dépôt) construit uniquement l’application du concours ; `kliche/` a son propre espace
de travail pnpm et n’est pas inclus dans ce build. Pour déployer Kliché Studio sur Vercel, créer **un nouveau projet** pointant
sur le répertoire racine `kliche/apps/studio`.

## Archives distinctes par application

```bash
pnpm package:apps            # ou : pnpm package:apps studio
```

| Archive | Contenu | Usage |
|---|---|---|
| `kliche-studio.zip` | Application Studio + paquets partagés côté interface (`contracts`, `permissions`, `ui`) | Déploiement indépendant de l'interface photographe (ex. projet Vercel dédié) ; nécessite l'API |
| `kliche-serveur.zip` | API + worker + paquets serveur + documentation | Déploiement du back-end commun aux trois applications |
| `kliche-complet.zip` | Monorepo complet, tests de bout en bout inclus | Développement |

Chaque archive contient uniquement des fichiers suivis par git (aucun `.env`), un `package.json` racine adapté, un lockfile réduit
et un README d'installation. Kliché Client (phase 3) et Kliché Administration (phase 7) seront ajoutées au script lors de leur
développement.
