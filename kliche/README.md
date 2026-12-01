# Kliché

Plateforme **open source** de gestion, de sélection, de retouche et de livraison photographique — pour les photographes et leurs clients.

Une solution **Danael Solutions** · Licence [AGPL-3.0-or-later](LICENSE) · [Contribuer](CONTRIBUTING.md) · [Sécurité](SECURITY.md)

| Application | Public | Statut |
|---|---|---|
| **Kliché Studio** (`apps/studio`) | Photographes et studios | Phase 1 livrée : compte, sécurité, onboarding, profil, studio, tableau de bord ; identité Kliché, animation d'ouverture, thèmes clair/sombre, recherche Ctrl+K |
| Kliché Client (`apps/client`) | Clients des photographes | Phase 3 |
| Kliché Administration (`apps/admin`) | Équipe Kliché | Phase 7 |

Ces applications s’appuient sur une **API centrale** (`services/api`) et un **worker** de tâches asynchrones (`services/worker`),
avec une base **PostgreSQL** unique.

## Démarrer

Essayer Kliché complet en conteneurs :

```bash
cp .env.example .env          # définir SECRET_KEY : openssl rand -base64 48
docker compose --profile app up -d --build      # Studio : http://localhost:3001 · emails : http://localhost:8025
```

Développer :

```bash
docker compose up -d          # PostgreSQL + boîte mail de test
pnpm install
cp .env.example .env    # générer SECRET_KEY : openssl rand -base64 48
pnpm db:migrate
pnpm dev                # API :4000 · Studio :3001 · documentation API : :4000/docs
```

Détails (création des bases, variables, production) : [`documentation/06-configuration-et-deploiement.md`](documentation/06-configuration-et-deploiement.md).

## Commandes

| Commande | Effet |
|---|---|
| `pnpm dev` | API, worker et Studio en mode développement |
| `pnpm test` | Tests unitaires et d’intégration (PostgreSQL réel) |
| `pnpm test:e2e` | Tests de bout en bout (Playwright) |
| `pnpm typecheck` | Vérification de types |
| `pnpm build` | Builds de production |
| `pnpm db:generate` | Génère une migration SQL après modification du schéma |
| `pnpm db:migrate` | Applique les migrations |
| `pnpm package:apps` | Produit une archive ZIP autonome par application dans `var/archives/` (Studio, Serveur, projet complet) |

## Documentation

0. [Analyse de l’existant](documentation/00-analyse-existant.md)
1. [Architecture](documentation/01-architecture.md)
2. [Modèle de données](documentation/02-modele-de-donnees.md)
3. [API](documentation/03-api.md) — [OpenAPI](documentation/api/openapi.json)
4. [Permissions](documentation/04-permissions.md)
5. [Sécurité](documentation/05-securite.md)
6. [Configuration et déploiement](documentation/06-configuration-et-deploiement.md)
7. [Tests](documentation/07-tests.md)
8. [Identité visuelle](documentation/08-identite-visuelle.md)
9. [Hébergement](documentation/09-hebergement.md)
10. [Progression](documentation/PROGRESSION.md)

## Licence

Copyright © 2026 Danael Solutions et les contributeurs de Kliché.

Kliché est un logiciel libre : vous pouvez le redistribuer et le modifier selon les termes de la GNU Affero General Public
License, version 3 ou (à votre choix) toute version ultérieure. Si vous proposez une version modifiée de Kliché à des
utilisateurs via un réseau, vous devez leur donner accès au code source de cette version (lien « Code source » de l'application,
réglable avec `NEXT_PUBLIC_SOURCE_URL`).
