# 07 — Tests

Tous les tests s’exécutent sur une **vraie base PostgreSQL** (`kliche_test`, recréée à chaque lancement) et, pour les tests de
bout en bout, sur la **vraie pile** (API + worker + Studio + navigateur Chromium). Aucun service n’est simulé, à l’exception du
transport email (en mémoire ou fichier) — le gabarit, le jeton et le lien sont ceux réellement produits.

```bash
pnpm test        # tests unitaires et d’intégration (92)
pnpm test:e2e    # tests de bout en bout Playwright (8) — démarre la pile si elle ne tourne pas
pnpm typecheck   # vérification de types de tous les paquets
```

## Couverture — Phase 1 (résultats du 1er décembre 2026 : 88 / 88 réussis)

| Suite | Fichier | Tests | Ce qui est vérifié |
|---|---|---|---|
| Permissions | `packages/permissions/test` | 9 | joker, `.all`, modèles de rôles cohérents avec le catalogue, retoucheur sans clients ni finances |
| Contrats | `packages/contracts/test` | 10 | normalisation email/pays, confirmation, consentements, téléphone, 249 pays, profil |
| Authentification (primitives) | `packages/auth/test` | 8 | jetons 256 bits, empreintes, Argon2id, sel, vérification factice |
| Emails | `packages/email/test` | 4 | lien présent, échappement HTML, transports |
| API — authentification | `services/api/test/auth.test.ts` | 26 | inscription complète (studio, 6 rôles, profil, tâche email, audit, jeton non stocké en clair) ; validation champ par champ ; doublon insensible à la casse ; slugs uniques ; message identique compte inconnu / mauvais mot de passe ; sessions par appareil ; blocage après 8 échecs ; déconnexion ; cookie volé inutilisable ; révocation d’un appareil / de tous ; impossible de révoquer la session d’un autre ; compte suspendu ; vérification d’email (usage unique, expiré, invalide, renvoi qui invalide l’ancien lien, limite de renvois) ; mot de passe oublié sans énumération ; réinitialisation (toutes sessions révoquées, ancien mot de passe refusé, jeton à usage unique, jeton de vérification refusé) ; changement de mot de passe ; origine inconnue refusée ; en-têtes ; 404 ; audit sans secrets |
| API — studio, permissions, onboarding, tableau de bord | `services/api/test/studio.test.ts` | 17 | profil et audit sans valeurs ; validation ; préférences ; email non modifiable ; propriétaire / retoucheur (403) / admin studio ; membre suspendu ; **isolation entre studios** ; contrainte de rôle inter-studio ; onboarding (prérequis serveur, étapes obligatoires, indisponibles, parcours, reprise) ; tableau de bord (données réelles, modules `planned`, chronologie, permission `dashboard.read`) |
| API — clients et prestations | `services/api/test/activity.test.ts` | 11 | recherche (nom, email, chiffres du téléphone) ; doublons par email / téléphone / nom, création forcée ; pagination par curseur sans doublon ; isolation entre studios (lecture, modification, rattachement) ; permissions par rôle ; prestation avec clients et rôles, onboarding validé, tableau de bord ; validation ; périodes et compteurs, recherche, type ; changement de statut et historique ; finances (acompte ≤ montant, solde, montants absents du journal, refus au photographe) ; **visibilité limitée aux prestations attribuées** ; remplacement des clients |
| Worker | `services/worker/test/worker.test.ts` | 7 | **pg-boss réel** : tâche traitée, enfilage transactionnel (annulation = aucune tâche), files et file d’échecs, planification ; gestionnaire email (déjà vérifié, utilisateur absent, erreur propagée pour reprise) ; nettoyage sélectif |
| Bout en bout — interface | `tests/e2e/specs/interface.spec.ts` | 4 | animation d'ouverture (affichée, passée au clic, non rejouée au rechargement, retirée seule) ; thème sombre mémorisé après rechargement ; recherche Ctrl+K au clavier ; déconnexion d'un autre appareil depuis le tableau de bord |
| Bout en bout — prestations | `tests/e2e/specs/prestations.spec.ts` | 1 | client créé ; doublon signalé et fiche existante choisie ; prestation depuis la fiche client avec un second client créé à la volée ; rôles ; finances en F CFA et solde ; changement de statut dans l'historique ; onglets, recherche ; indicateurs du tableau de bord |
| Bout en bout — parcours | `tests/e2e/specs` | 3 | inscription (validation client puis serveur) → onboarding complet → tableau de bord → lien de vérification lu dans l’email réellement écrit par le worker → navigation → appareils → déconnexion → mauvais / bon mot de passe → mot de passe oublié depuis un 2ᵉ navigateur → réinitialisation → 1ʳᵉ session révoquée → connexion ; onboarding interrompu puis repris ; navigation mobile sans défilement horizontal |

Contrôle de pertinence : une mutation volontaire (désactivation de la vérification d’origine) fait bien échouer le test
correspondant.

## Non couvert à ce stade

- Tests de charge (prévus avec le module Photos : galeries volumineuses, imports, ZIP — §34.7).
- Audit d’accessibilité outillé (axe) : les composants suivent les bonnes pratiques (labels, `aria-describedby`, focus visible,
  navigation clavier, `prefers-reduced-motion`), sans audit automatisé pour l’instant.
- Envoi SMTP réel (le transport SMTP utilise nodemailer ; il doit être vérifié avec le fournisseur choisi avant la mise en ligne).
