# 04 — Permissions

Source : `packages/permissions/src/index.ts`.

## Principe

- **Permissions** : définies dans le code, une par contrôle réel côté API (`<module>.<action>`).
  Le suffixe `.all` étend une permission à toutes les ressources du studio ; sans lui, l’accès se limitera aux ressources
  attribuées au membre (prestations, galeries, sélections assignées — appliqué dès la Phase 2).
- **Rôles** : des données. À la création d’un studio, six rôles système sont copiés depuis des modèles. Un studio pourra créer
  ses propres rôles (module Équipe) ; seul le rôle **Propriétaire** est verrouillé.
- **Vérification** : à chaque requête, côté serveur (`requireStudio(request, 'permission')`). L’interface masque ou désactive les
  actions non permises, mais ce n’est qu’un confort : le refus vient toujours de l’API (403 `FORBIDDEN`).
- **Isolation** : la session désigne un studio actif ; une adhésion suspendue ou retirée coupe l’accès immédiatement ;
  la base interdit d’attribuer à un membre le rôle d’un autre studio (clé étrangère composite).

## Modèles de rôles

| Permission | Propriétaire | Admin studio | Photographe | Retoucheur | Assistant | Gestionnaire |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `studio.read` | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| `studio.update` | ✔ | ✔ | | | | |
| `studio.members.read` | ✔ | ✔ | | | | ✔ |
| `studio.members.manage` · `studio.roles.manage` | ✔ | ✔ | | | | |
| `studio.billing.manage` | ✔ | | | | | |
| `studio.audit.read` | ✔ | ✔ | | | | |
| `dashboard.read` | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| `clients.read` | ✔ | ✔ | ✔ | | ✔ | ✔ |
| `clients.write` | ✔ | ✔ | | | | ✔ |
| `events.read` (attribuées) | ✔ | ✔ | ✔ | | ✔ | ✔ |
| `events.read.all` | ✔ | ✔ | | | | ✔ |
| `events.write` | ✔ | ✔ | ✔ | | | ✔ |
| `events.finance.read` | ✔ | ✔ | | | | ✔ |
| `galleries.read` | ✔ | ✔ | ✔ | | ✔ | ✔ |
| `galleries.write` · `galleries.publish` | ✔ | ✔ | ✔ | | | |
| `photos.read` | ✔ | ✔ | ✔ | ✔ | ✔ | |
| `photos.upload` | ✔ | ✔ | ✔ | | ✔ | |
| `photos.delete` | ✔ | ✔ | | | | |
| `selections.read` | ✔ | ✔ | ✔ | ✔ | | |
| `selections.manage` | ✔ | ✔ | ✔ | | | |
| `retouching.read` · `retouching.manage` | ✔ | ✔ | | ✔ | | |
| `deliveries.manage` | ✔ | ✔ | ✔ | | | |
| `feedback.read` | ✔ | ✔ | ✔ | | | ✔ |
| `analytics.read` | ✔ | ✔ | | | | ✔ |
| `storage.read` | ✔ | ✔ | | | | |

Permissions effectivement contrôlées : `studio.read`, `studio.update`, `dashboard.read` (phase 1) ; `clients.read`, `clients.write`, `events.read`, `events.read.all`, `events.write`, `events.finance.read` (phase 2a). Les autres sont déclarées
pour concevoir les rôles dès maintenant ; chacune sera branchée sur l’API avec le module correspondant.

## Rôles de la plateforme (application Administration, Phase 7)

`users.platform_role` : `super_admin`, `admin`, `support`. Ils sont distincts des rôles de studio : un administrateur Kliché n’est
pas membre des studios qu’il supervise, ses sessions ont la portée `admin` (MFA obligatoire) et chacune de ses interventions est
journalisée.
