# 02 — Modèle de données

Source de vérité : `packages/database/src/schema/*.ts` (Drizzle). Migrations SQL générées et versionnées dans
`packages/database/migrations/` (`pnpm db:generate`, puis `pnpm db:migrate`).

## 1. Principes

- **PostgreSQL**, identifiants `uuid` (jamais d’identifiant séquentiel exposé), horodatages `timestamptz`.
- **Isolation par studio** : toute donnée métier porte `studio_id` ; les requêtes filtrent sur le studio de la session.
- **Intégrité en base**, pas seulement dans le code : clés étrangères, contraintes `CHECK`, unicités.
- **Aucun fichier en base** : seulement des références vers le stockage objet (`*_file_key`).
- **Aucun secret en clair** : mots de passe en Argon2id, jetons (session, email) en SHA-256, adresses IP en HMAC.
- **Suppression logique** (`deleted_at`) pour les entités métier ; suppression définitive des données techniques expirées par
  le worker.

## 2. Tables livrées en Phase 1

```text
users ─┬─< sessions >── studios (studio actif de la session)
       ├─< auth_tokens
       ├── user_onboarding (1-1)
       ├── photographer_profiles (1-1) >── studios
       ├─< studio_members >── studio_roles >── studios
       └─< studios (owner_id)
audit_logs >── users, studios
rate_limit_buckets (technique)
```

| Table | Rôle | Contraintes et index notables |
|---|---|---|
| `users` | Comptes (photographes, membres, admins Kliché) | `email` unique et **normalisé** (`CHECK email = lower(btrim(email))`) ; pays ISO-2 (`CHECK`) ; index partiel sur `platform_role` |
| `sessions` | Une session par appareil | `token_hash` unique ; `scope` (`studio`/`admin`) ; `active_studio_id` ; index partiel des sessions actives par utilisateur ; `mfa_verified_at` prévu pour l’admin |
| `auth_tokens` | Jetons à usage unique (vérification email, réinitialisation) | `token_hash` unique ; `email` au moment de l’émission (un changement d’adresse invalide le jeton) ; consommation atomique |
| `rate_limit_buckets` | Compteurs anti-abus partagés entre instances | clé primaire `key`, index `reset_at` |
| `studios` | Tenant | `slug` unique, `CHECK` de format ; `kind` (`solo`/`team`) ; `settings` JSON (réglages par défaut des galeries, validés par Zod) ; `logo_file_key` (Phase 2) |
| `studio_roles` | Rôles du studio (copiés des modèles, modifiables) | unique `(studio_id, key)` ; `permissions text[]` ; `locked` |
| `studio_members` | Adhésion utilisateur ↔ studio | unique `(studio_id, user_id)` ; **clé étrangère composite `(role_id, studio_id)` → `studio_roles(id, studio_id)`** : impossible d’attribuer le rôle d’un autre studio |
| `photographer_profiles` | Profil public du photographe | unique `user_id` ; `specialties text[]` |
| `user_onboarding` | Progression de l’onboarding | étapes terminées / passées, `completed_at`, `dismissed_at` |
| `audit_logs` | Journal des actions sensibles | index `(studio_id, created_at desc)` et `(actor_user_id, created_at desc)` ; `metadata` sans valeurs personnelles (noms des champs modifiés seulement) |

Écarts assumés par rapport au §26 du cahier des charges :

- `studios` remplace le couple `studios` / « photographe indépendant » : un indépendant a un studio `solo` (A5).
- `photographers_profiles` → `photographer_profiles` (une ligne par utilisateur, rattachée au studio).
- `studio_members.role` + `permissions` → `role_id` vers `studio_roles` (rôles personnalisables, §20.2).
- Ajouts : `sessions`, `auth_tokens`, `rate_limit_buckets`, `user_onboarding`, nécessaires à l’authentification et à l’onboarding.

## 3. Tables livrées en phase 2a (migration `0001_clients_prestations`)

| Table | Rôle | Contraintes et index notables |
|---|---|---|
| `clients` | Base clients du studio | `phone_digits` **colonne générée** (chiffres seuls) pour rapprocher les formats ; index trigramme (`pg_trgm`) pour la recherche ; email normalisé (`CHECK`) ; suppression logique |
| `events` | Prestations | statut (11 valeurs du cahier des charges) ; index `(studio_id, event_date desc, id)` pour la pagination ; index trigramme sur le titre |
| `event_clients` | Clients d'une prestation, avec rôle et ordre | **clés étrangères composites** `(event_id, studio_id)` et `(client_id, studio_id)` : impossible de lier une prestation à un client d'un autre studio |
| `event_members` | Membres attribués | sans `events.read.all`, un membre ne voit que ses prestations ; le créateur est attribué automatiquement |
| `event_finances` | Budget, montant, acompte (unités mineures de la devise), notes | table séparée, lue seulement avec `events.finance.read` ; montants positifs (`CHECK`) ; jamais journalisés |

Détection des doublons de clients (jamais de fusion automatique) : même email, mêmes 8 derniers chiffres de téléphone, ou
similarité de nom ≥ 0,6 (`similarity()` de `pg_trgm`). L'historique d'une fiche (client ou prestation) provient du journal d'audit
(index `(entity_type, entity_id, created_at desc)`).

## 4. Modèle cible des phases suivantes (conception, non encore migré)

| Phase | Tables | Notes de conception |
|---|---|---|
| 2 | `photos`, `photo_versions` | `photo_versions.version_type` (`original`, `thumbnail`, `preview`, `watermarked`, `retouched`) ; unique `(photo_id, version_type, revision)` ; `checksum` SHA-256 + index `(studio_id, checksum)` pour les doublons |
| 2 | `galleries`, `gallery_photos`, `gallery_clients` | `gallery_photos.position` ; permissions de galerie en colonnes typées (téléchargement, sélection, quota, filigrane, expiration) |
| 2 | `uploads` | suivi des imports (statut, octets reçus, identifiant d’envoi multipart S3) pour la reprise |
| 2 | `storage_usage` | agrégats par studio / prestation / galerie, recalculables à partir de `photo_versions.size_bytes` |
| 2 | `activity_events` | chronologie métier à fort volume (consultations, téléchargements), séparée de `audit_logs` |
| 3 | `gallery_access_tokens`, `gallery_sessions`, `selections`, `selection_items` | jeton haché, révocable, expirant ; une sélection par client et par galerie ; `selection_items` unique `(selection_id, photo_id)` |
| 4 | `retouch_tasks` | statut par photo sélectionnée, lien original → version retouchée |
| 5 | `deliveries`, `download_archives`, `gallery_access_logs` | ZIP générés en tâche de fond, expirants |
| 6 | `feedback` | version du formulaire, consentement témoignage (décoché par défaut) |
| 5 | `notifications`, `notification_preferences` | |
| 7 | `support_tickets`, `support_messages` | |
| 8 | `plans`, `subscriptions`, `payments`, `invoices` | prix et quotas en base, jamais dans le code ; `provider` + `provider_reference` (aucune donnée bancaire) |
