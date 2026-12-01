# 01 — Architecture

## 1. Vue d’ensemble

Monolithe modulaire (§23.1) : une API centrale découpée par domaine métier, un worker pour les tâches asynchrones, trois
applications web indépendantes. Une seule base PostgreSQL, qui porte aussi la file de tâches.

```text
  Navigateur                Navigateur                Navigateur
      │                         │                         │
┌─────▼──────┐           ┌──────▼─────┐            ┌──────▼─────┐
│ Studio     │           │ Client     │            │ Admin      │
│ Next.js    │ :3001     │ (Phase 3)  │ :3002      │ (Phase 7)  │ :3003
│ /api/* ──┐ │           │ /api/* ──┐ │            │ /api/* ──┐ │
└──────────┼─┘           └──────────┼─┘            └──────────┼─┘
           └────────────────────────┼─────────────────────────┘
                                    ▼  (relais Next.js, même origine)
                         ┌─────────────────────┐
                         │ API Fastify  :4000  │  /v1/auth, /v1/me, /v1/studio,
                         │ (services/api)      │  /v1/onboarding, /v1/dashboard…
                         └───┬────────────┬────┘
              écritures +    │            │  enfile des tâches
              lecture        ▼            ▼  (dans la même transaction)
                   ┌──────────────────────────────┐        ┌───────────────────┐
                   │ PostgreSQL                   │◄───────│ Worker            │
                   │  schéma public : données     │ tâches │ (services/worker) │──► SMTP
                   │  schéma pgboss : file        │        │ emails, nettoyage │
                   └──────────────────────────────┘        └───────────────────┘
                                                            Phase 2 : stockage S3,
                                                            traitement d’images, ZIP
```

## 2. Décisions (ADR courts)

| # | Décision | Raison | Alternative écartée |
|---|---|---|---|
| A1 | **Monorepo pnpm** `cliche/` (apps, services, packages) | Contrats et permissions partagés, déploiements indépendants (§25) | Dépôts séparés : duplication des contrats |
| A2 | **API Fastify 5 + Zod 4** (`fastify-type-provider-zod`) | Validation des entrées et des sorties par les mêmes schémas que le frontend ; OpenAPI généré automatiquement (§29) | Routes API Next.js : couplerait l’API à une des trois applications |
| A3 | **PostgreSQL 16 + Drizzle ORM** | Relationnel, contraintes et index explicites, migrations SQL versionnées et relisibles, aucun binaire externe (contrairement à Prisma) | Prisma (moteur binaire, téléchargement au build), MongoDB (relations) |
| A4 | **Authentification maison, sur des primitives éprouvées** : Argon2id, jetons aléatoires 256 bits stockés hachés (SHA-256), cookie httpOnly | Contrôle total (sessions par appareil, révocation, portée studio/admin), aucune dépendance à un service tiers, testable | Bibliothèque d’auth complète : surface d’API mouvante, tables imposées |
| A5 | **Studio = tenant** : chaque photographe possède un studio (solo ou équipe) ; toute donnée métier porte `studio_id` | Isolation uniforme indépendants / studios (§3.1, §20.3) | Données rattachées à l’utilisateur : migration douloureuse le jour où il crée une équipe |
| A6 | **Permissions dans le code, rôles en base** | Les permissions correspondent à des contrôles réels ; les rôles sont personnalisables par studio (§20.2) | Rôles codés en dur |
| A7 | **File de tâches pg-boss** (dans PostgreSQL) | Reprises, délai exponentiel, file des échecs définitifs, planification ; **enfilage transactionnel** ; aucune infrastructure en plus | Redis + BullMQ : un service de plus dès le MVP |
| A8 | **Relais `/api` par Next.js** (rewrites) | Même origine pour le navigateur : pas de CORS, cookie propre à chaque application (Studio et Admin isolés) | Appels directs cross-origin |
| A9 | **Jeton des emails dans le fragment d’URL** (`#token=`) | Ni journaux serveur, ni en-tête Referer, ni consommation par les scanners de liens (la validation est un POST) | Jeton en paramètre de requête |
| A10 | **Le jeton est généré par le worker au moment de l’envoi** | Aucun jeton en clair ni en base ni dans la file | Jeton généré par l’API et transmis à la file |

## 3. Organisation du code

```text
cliche/
├── apps/
│   └── studio/                 Cliché Studio (Next.js 16, React 19, Tailwind 4)
├── services/
│   ├── api/                    API centrale (Fastify) — modules : auth, account, onboarding, dashboard
│   └── worker/                 Tâches asynchrones (pg-boss) — emails, nettoyage
├── packages/
│   ├── config/                 Lecture et validation des variables d’environnement
│   ├── contracts/              Schémas Zod partagés API ↔ applications (entrées, sorties, listes de référence)
│   ├── database/               Schéma Drizzle, migrations SQL, client, outils de test
│   ├── permissions/            Catalogue des permissions, modèles de rôles, vérification
│   ├── auth/                   Hachage des mots de passe, jetons, jetons à usage unique
│   ├── email/                  Gabarits et transports (SMTP, fichier, mémoire)
│   ├── jobs/                   Files, politiques de reprise, client d’enfilage
│   └── ui/                     Jetons de design et composants accessibles partagés
├── tests/e2e/                  Tests de bout en bout Playwright
└── documentation/
```

Règles de dépendance : `apps/*` ne dépendent que de `contracts`, `permissions`, `ui` (aucun accès base) ;
`services/*` dépendent des paquets serveur ; `contracts` ne dépend que de Zod (utilisable côté navigateur).

## 4. Flux d’une requête authentifiée

1. Le navigateur appelle `/api/v1/...` sur l’application ; Next.js relaie vers l’API.
2. Hook `onRequest` : vérification d’origine (requêtes modifiantes), lecture du cookie, empreinte SHA-256, recherche de la session
   (non révoquée, non expirée, compte actif), chargement de l’adhésion au studio actif et des permissions du rôle.
3. Le gestionnaire appelle `requireStudio(request, 'permission')` : refus 401/403 sinon.
4. Validation Zod du corps ; écritures en transaction ; journal d’audit ; tâches enfilées dans la même transaction.
5. Réponse validée par le schéma de sortie (une réponse non conforme au contrat est une erreur 500 journalisée).

## 5. Évolutions prévues de l’architecture

- **Phase 2** : module Stockage (S3-compatible, URL présignées, envois multipart reprenables), file `image.process`
  (miniatures, aperçus, filigrane avec `sharp`), tables `events`, `clients`, `galleries`, `photos`, `photo_versions`,
  `activity_events` (chronologie à fort volume, séparée du journal d’audit).
- **Phase 3** : application `apps/client` ; accès galerie par jeton (`gallery_access_tokens`), session de galerie distincte.
- **Phase 7** : application `apps/admin` ; sessions de portée `admin` avec MFA obligatoire (TOTP).
- Si la charge l’exige : workers dédiés par file (images, emails), cache Redis pour les sessions, CDN devant les aperçus.
