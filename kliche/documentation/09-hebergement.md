# 09 — Hébergement

Kliché est un logiciel libre : n'importe qui peut l'installer (voir « Auto-hébergement »). Ce document décrit aussi
**l'instance officielle** de Danael Solutions et les raisons de ces choix.

## Choix pour l'instance officielle

| Besoin | Choix | Pourquoi |
|---|---|---|
| Code source | GitHub, dépôt `kliche`, licence AGPL-3.0-or-later | Visibilité open source, intégration continue, signalement privé des failles |
| Application Studio, API, worker, PostgreSQL | **Render**, région Francfort | Les trois processus et la base sur une même plateforme, **réseau privé** (l'API n'est jamais exposée), base managée avec sauvegardes quotidiennes, déploiement automatique à chaque version, configuration décrite dans `render.yaml` |
| Photos (phase 2) | **Cloudflare R2** | Compatible S3, **aucun frais de sortie** (les téléchargements de galeries sont le premier poste de trafic), diffusion par le réseau Cloudflare présent en Afrique de l'Ouest (Abidjan, Dakar, Lagos, Accra) |
| Emails | **Brevo** (SMTP) | Fournisseur européen (RGPD), 300 emails/jour gratuits puis offres à faible coût, domaine d'envoi authentifié (SPF, DKIM, DMARC) |
| Nom de domaine et DNS | **Cloudflare** | DNS rapide, HTTPS, protection contre les abus ; même compte que R2 |

Aucun de ces choix n'enferme Kliché : PostgreSQL standard, stockage S3 standard, SMTP standard, images Docker standard. Changer de
fournisseur = changer des variables d'environnement.

```text
                 Internet (HTTPS, Cloudflare DNS)
                          │
                ┌─────────▼─────────┐
                │ kliche-studio     │  service web public (Render)
                │ /api → relais     │
                └─────────┬─────────┘
                 réseau privé Render
          ┌───────────────┴───────────────┐
┌─────────▼─────────┐           ┌─────────▼─────────┐
│ kliche-api        │           │ kliche-worker     │──► Brevo (SMTP)
│ service privé     │           │ tâches de fond    │
└─────────┬─────────┘           └─────────┬─────────┘
          └───────────────┬───────────────┘
                ┌─────────▼─────────┐            ┌────────────────────┐
                │ PostgreSQL 16     │            │ Cloudflare R2      │ photos (phase 2),
                │ (managé, Render)  │            │ + réseau Cloudflare│ envoi direct depuis
                └───────────────────┘            └────────────────────┘ le navigateur
```

Ordre de grandeur des coûts au démarrage (tarifs publics, à vérifier) : 3 services Render « starter » + base « basic-1gb »
≈ 40 €/mois ; R2 ≈ 0,015 $/Go/mois (10 Go gratuits) ; Brevo gratuit jusqu'à 300 emails/jour.

## Mise en ligne sur Render

1. Créer les comptes Render, Cloudflare et Brevo ; dans Brevo, authentifier le domaine d'envoi et créer une clé SMTP.
2. Render → **New → Blueprint** → choisir le dépôt `kliche` : `render.yaml` crée la base, l'API, le worker et Studio.
3. Renseigner les valeurs demandées : `APP_STUDIO_URL` (ex. `https://studio.kliche.app`), `APP_CLIENT_URL`, `APP_ADMIN_URL`,
   `SMTP_URL` (`smtps://IDENTIFIANT:CLE@smtp-relay.brevo.com:465`), `EMAIL_FROM`.
4. Dans Cloudflare, faire pointer `studio.kliche.app` vers le service Render `kliche-studio` (domaine personnalisé Render).
5. Chaque nouvelle version poussée sur `main` est construite et déployée ; les migrations s'exécutent avant la mise en service
   (`preDeployCommand`).

## Auto-hébergement (Docker)

Prérequis : un serveur avec Docker, un nom de domaine et un proxy HTTPS (Caddy, Traefik, Nginx…) devant le port de Studio.

```bash
cp .env.example .env        # définir SECRET_KEY, POSTGRES_PASSWORD, APP_STUDIO_URL, SMTP_URL, EMAIL_FROM
docker compose --profile app up -d --build
```

Services : `postgres`, `migrate` (s'exécute puis s'arrête), `api` (privé), `worker`, `studio` (port 3001), `mailpit` (boîte de test,
à remplacer par un vrai SMTP en production). Seul Studio doit être exposé, et uniquement en HTTPS (cookies `Secure`).

Images : `docker/api.Dockerfile`, `docker/worker.Dockerfile`, `docker/studio.Dockerfile` — utilisateur non-root, dépendances de
production uniquement, vérification de santé de l'API (`/ready`), configuration lue au démarrage (une même image pour toutes les
installations).

## Vérifications effectuées

La pile `docker compose --profile app` a été construite et lancée : migrations appliquées, inscription via Studio, email envoyé
en SMTP par le worker et reçu, lien de confirmation validé, session active, requête d'une origine étrangère refusée (403).
Le fichier `render.yaml` et le workflow `.github/workflows/ci.yml` n'ont pas pu être exécutés ici (ils le seront par Render et
GitHub Actions) : leurs commandes sont celles vérifiées localement.
