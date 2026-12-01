# Progression du projet Kliché

| Phase | Objectif | Statut |
|---|---|---|
| 0 | Analyse de l’existant | ✅ Terminée — voir `00-analyse-existant.md` |
| **1** | **Fondations : architecture, base de données, authentification, permissions, profil, onboarding, tableau de bord** | ✅ **Livrée** |
| **1 bis** | **Identité Kliché : logo et déclinaisons, animation d'ouverture, nouvelle interface (maquette de référence), thèmes clair/sombre, recherche, application installable** | ✅ Livrée |
| 1 ter | Open source et hébergement : AGPL-3.0, Docker, Render, intégration continue | ✅ Livrée |
| **2a** | **Clients et prestations** : base clients (recherche, doublons signalés), prestations (statuts, clients multiples avec rôles, finances séparées, attribution), fiches et historiques, indicateurs réels du tableau de bord | ✅ **Livrée — en attente de validation** |
| 2b | Stockage (Cloudflare R2 / S3), import des photos (reprise), traitement d'images, galeries | À faire |
| 3 | Galerie client : accès, consultation, sélection, commentaires, validation | À faire |
| 4 | Retouche : réception, téléchargement, statuts, versions, galerie finale | À faire |
| 5 | Livraison : téléchargements, ZIP, QR code, expiration, notifications | À faire |
| 6 | Expérience : avis, ressentis, statistiques | À faire |
| 7 | Administration : comptes, stockage, support, supervision (MFA admin) | À faire |
| 8 | Monétisation : offres, quotas, paiements, facturation | À faire |

## Phase 1 — détail

| Exigence du cahier des charges | Statut | Où |
|---|---|---|
| §2 Architecture : 3 applications, API et données centralisées | ✅ Fondations (API, worker, Studio) ; Client et Admin prévus phases 3 et 7 | `01-architecture.md` |
| §5.1 Inscription (tous les champs, CGU, confidentialité, vérification email) | ✅ | `/inscription`, `POST /v1/auth/register` |
| §5.2 Connexion, mot de passe oublié, réinitialisation, sessions, déconnexion, appareils, déconnexion de tous, protection contre les tentatives | ✅ | `/connexion`, `/parametres?onglet=securite` |
| §5.3 Onboarding en 8 étapes, reprenable | ✅ 6 étapes actives ; **logo** (module Stockage) et **première prestation** (module Prestations) affichées verrouillées, débloquées en Phase 2 | `/bienvenue` |
| §6 Tableau de bord | ✅ Partiel, sans donnée fictive : onboarding, profil, sécurité, équipe, chronologie réelle. Les 15 indicateurs d’activité et les graphiques dépendent des modules des phases 2 à 6 et sont signalés comme tels | `/` |
| §20 Rôles et permissions évolutifs, isolation | ✅ Catalogue, 6 rôles par studio, contrôle serveur ; gestion de l’équipe (invitations) dans le module Équipe | `04-permissions.md` |
| §22.6 Journal des actions sensibles | ✅ Côté données ; consultation dans l’Administration (Phase 7) | `audit_logs` |
| §26 Base de données | ✅ Tables de la phase + conception du modèle cible | `02-modele-de-donnees.md` |
| §27 Sécurité | ✅ Voir mesures et risques | `05-securite.md` |
| §29 API documentée | ✅ OpenAPI 3.1 généré, `/docs` | `03-api.md`, `api/openapi.json` |
| §30 Tâches asynchrones (retry, backoff, file d’échecs) | ✅ pg-boss | `packages/jobs` |
| §32 Design responsive et accessible | ✅ Ordinateur / mobile vérifiés | captures, tests e2e |

## Décisions

- Kliché est une **application web open source**, utilisée par plusieurs photographes dès le départ : l'architecture reste
  indépendante de tout fournisseur (PostgreSQL standard, stockage compatible S3, SMTP standard) pour pouvoir être auto-hébergée.

- Licence **AGPL-3.0-or-later** ; hébergement **Render** (Francfort) ; photos sur **Cloudflare R2** ; emails **Brevo** (voir 09-hebergement).

## En attente

1. **Dépôt dédié `kliche`** : la création de dépôt est refusée à l'intégration GitHub de cette session ; il doit être créé sur
   github.com (vide, privé), puis le code `kliche/` y sera transféré.
2. **Documents légaux** : validation juridique des CGU et de la politique de confidentialité provisoires.
