# 03 — API

- Documentation interactive : `http://localhost:4000/docs` (activée hors production, `ENABLE_API_DOCS`).
- Spécification OpenAPI 3.1 générée depuis le code : `documentation/api/openapi.json` (`pnpm --filter @kliche/api openapi`).

## Conventions

| Sujet | Règle |
|---|---|
| Versionnement | Préfixe `/v1` ; `/health` et `/ready` hors version |
| Format | JSON uniquement (`application/json`) ; corps limités à 256 Ko |
| Authentification | Cookie de session `httpOnly`, `SameSite=Lax`, `Secure` en production (`__Host-kliche_session`) |
| Validation | Entrées **et sorties** validées par les schémas Zod de `@kliche/contracts` |
| Erreurs | `{ "error": { "code", "message", "details"?: [{ "path", "message" }], "retryAfterSeconds"? } }` |
| Codes | `VALIDATION_ERROR` 400 · `UNAUTHENTICATED` 401 · `INVALID_CREDENTIALS` 401 · `FORBIDDEN` / `ORIGIN_REJECTED` / `ACCOUNT_SUSPENDED` 403 · `NOT_FOUND` 404 · `EMAIL_TAKEN` / `PRECONDITION_FAILED` 409 · `TOKEN_INVALID` / `TOKEN_EXPIRED` / `TOKEN_USED` 400 · `RATE_LIMITED` 429 (+ en-tête `Retry-After`) · `INTERNAL_ERROR` 500 |
| Traçabilité | En-tête `x-request-id` sur chaque réponse ; `cache-control: no-store` |
| Pagination | Les listes renvoient `{ items, nextCursor }` (curseur opaque) — appliqué dès les premières listes volumineuses (Phase 2) |

## Points d’accès livrés (Phase 1)

| Méthode | Chemin | Accès | Description |
|---|---|---|---|
| GET | `/health` | public | Le processus répond |
| GET | `/ready` | public | Base joignable (503 sinon) |
| POST | `/v1/auth/register` | public, limité | Crée compte + studio + rôles + profil, ouvre une session, enfile l’email de vérification |
| POST | `/v1/auth/login` | public, limité | Erreur identique compte inconnu / mauvais mot de passe |
| POST | `/v1/auth/logout` | session | Révoque la session courante |
| GET | `/v1/auth/session` | session | Utilisateur, studio actif, permissions effectives, état d’onboarding |
| POST | `/v1/auth/email/verify` | public, limité | Consomme le jeton (lien ouvrable sur un autre appareil) |
| POST | `/v1/auth/email/resend` | session, limité | Nouveau lien (l’ancien devient invalide) |
| POST | `/v1/auth/password/forgot` | public, limité | Réponse identique que le compte existe ou non |
| POST | `/v1/auth/password/reset` | public, limité | Nouveau mot de passe, **toutes les sessions révoquées** |
| POST | `/v1/auth/password/change` | session, limité | Exige le mot de passe actuel, déconnecte les autres appareils |
| GET | `/v1/auth/sessions` | session | Appareils connectés |
| DELETE | `/v1/auth/sessions/:id` | session | Déconnecte un appareil (uniquement les siens) |
| POST | `/v1/auth/sessions/revoke-all` | session | `keepCurrent` : déconnecter les autres appareils / tous |
| PATCH | `/v1/me` | session | Nom, téléphone, pays, ville, préférences (l’email n’est pas modifiable ici) |
| GET / PATCH | `/v1/me/profile` | session | Profil professionnel |
| GET | `/v1/studio` | `studio.read` | Studio actif |
| PATCH | `/v1/studio` | `studio.update` | Informations et réglages par défaut des galeries |
| GET | `/v1/onboarding` | studio | État des 8 étapes |
| POST | `/v1/onboarding/steps/:step/complete` | studio | Valide une étape **après vérification serveur des prérequis** |
| POST | `/v1/onboarding/steps/:step/skip` | studio | Passe une étape facultative |
| POST | `/v1/onboarding/dismiss` · `/resume` | studio | Terminer plus tard / reprendre |
| GET | `/v1/dashboard` | `dashboard.read` | Données réelles ; modules non livrés signalés `planned`, sans chiffre |

## Points d'accès livrés (phase 2a)

| Méthode | Chemin | Permission | Description |
|---|---|---|---|
| GET | `/v1/clients` | `clients.read` | Liste, recherche (nom, email, chiffres du téléphone), tri par nom ou date, pagination par curseur, total |
| POST | `/v1/clients` | `clients.write` | Création ; 409 `DUPLICATE_SUSPECTED` avec les candidats, sauf `force: true` |
| GET | `/v1/clients/:id` | `clients.read` | Fiche + prestations liées (visibles par ce membre) |
| GET | `/v1/clients/:id/history` | `clients.read` | Historique |
| PATCH / DELETE | `/v1/clients/:id` | `clients.write` | Modification ; suppression logique |
| GET | `/v1/events` | `events.read` | Liste par période (`upcoming`, `in_progress`, `completed`, `cancelled`, `all`), type, recherche, client ; compteurs par période ; curseur |
| POST | `/v1/events` | `events.write` | Création avec clients et rôles ; créateur attribué ; valide l'étape d'onboarding « première prestation » |
| GET | `/v1/events/:id` · `/history` | `events.read` | Fiche (finances seulement avec `events.finance.read`), historique |
| PATCH | `/v1/events/:id` | `events.write` | Informations et statut (changement de statut journalisé avec ancien / nouveau) |
| PUT | `/v1/events/:id/clients` | `events.write` | Remplace les clients (même studio, sans doublon) |
| PUT | `/v1/events/:id/finance` | `events.write` + `events.finance.read` | Devise, budget, montant, acompte (≤ montant), notes ; solde calculé |
| DELETE | `/v1/events/:id` | `events.write` | Suppression logique |

Sans `events.read.all`, toutes ces routes se limitent aux prestations attribuées au membre (une prestation non attribuée répond 404).

## Limites de débit (partagées entre instances, en base)

| Règle | Limite |
|---|---|
| Connexion par IP | 30 / 15 min |
| Échecs de connexion par adresse email | 8 / 15 min (puis blocage, même avec le bon mot de passe) |
| Inscription par IP | 10 / heure |
| Mot de passe oublié | 10 / 15 min par IP ; 3 emails / heure par adresse (au-delà : ignoré silencieusement) |
| Vérification d’email par IP | 30 / 15 min |
| Renvoi de l’email de vérification | 3 / 15 min par compte |
| Réinitialisation par IP | 20 / 15 min |
| Changement de mot de passe | 5 / 15 min par compte |
| Global (par instance) | 600 requêtes / min par IP |
